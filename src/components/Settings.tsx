// 설정 패널 — 알림·지역·화면 순서·모노크롬 화면 안내
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bell, ChatCircleText, Clock, DeviceMobile, GearSix, House, Leaf, MapPin, Moon, Palette, PuzzlePiece, ShareFat, Star, Sun, ThermometerHot, TShirt, Umbrella, X } from '../icons'
import { installHint, onInstallChange, promptInstall, type InstallHint } from '../lib/install'
import { detectInApp, openInBrowser } from '../lib/inapp'
import { APK_URL, isNativeApp, pinWidget, showApkDownload, widgetInfo } from '../lib/nativeWidget'
import {
  disableNotify,
  enableNotify,
  getNotifyState,
  getRainAlert,
  sendTestPush,
  setRainAlert,
  getPushAlerts,
  setPushAlerts,
  type PushAlerts,
  type NotifyState,
} from '../lib/push'
import type { Place } from '../lib/places'
import { FALLBACK_NOTIFY_PLACE, notifyPlaceName, type NotifyPlace } from '../lib/notifyPlace'
import AppNotifySection from './AppNotifySection'
import OrderList from './OrderList'
import { BLOCK_LABEL, DEFAULT_BLOCKS, type BlockKey } from '../lib/blocks'
import { DEFAULT_ORDER, SECTION_LABEL, moveItem, type SectionKey } from '../lib/sections'
import { PERSONAS, say, type Persona } from '../../supabase/functions/_shared/persona.ts'
import { DETAIL_KEYS, moveDetailSection } from '../lib/journal'
import type { CommutePrefs } from '../lib/commute'
import { feelLabel } from '../lib/feel'
import { trackEvent, type VisitorCounts } from '../lib/track'
import { useBackClose } from '../lib/useBackClose'

const AM_HOURS = [6, 7, 8, 9, 10]
const PM_HOURS = [16, 17, 18, 19, 20, 21]

const NIGHT_KEY = 'eojeboda:nighttime'
const MORNING_KEY = 'eojeboda:morningtime'
const WIDGET_HOWTO = '홈 화면 빈 곳을 길게 누른 뒤 「위젯」에서 「무능한 날씨예측기」를 골라 주세요.'
const fmt = (v: string) => `${v.slice(0, 2)}:${v.slice(2)}`
const MORNING_TIMES = ['0600', '0630', '0700', '0730', '0800', '0830', '0900']
const NIGHT_TIMES = ['2100', '2130', '2200', '2230', '2300']

interface Props {
  /** 지금 화면에 보고 있는 지역 (위젯 안내에 쓴다) */
  loc: { lat: number; lon: number; label: string }
  /** 날씨 알림 기준 지역 = 기본 지역 (lib/notifyPlace). null 이면 위치를 몰라 서울 기본 위치 */
  notifyPlace: NotifyPlace | null
  favorites: Place[]
  /** 처음 열 때 보여줄 지역 (current 또는 장소 id) */
  homeId: string
  onSetHome: (id: string) => void
  sectionOrder: SectionKey[]
  persona: Persona
  onSetPersona: (p: Persona) => void
  /** 값이 오를 때마다 설정을 연다 (안내 팝업의 바로가기) */
  openSignal?: number
  /** 설정 밖에서 알림 상태가 바뀌면 오른다 → 다시 읽는다 */
  notifySignal?: number
  onSetOrder: (next: SectionKey[]) => void
  /** 메인 화면 큰 블록 순서 */
  blockOrder: BlockKey[]
  onSetBlocks: (next: BlockKey[]) => void
  /** 값이 오를 때마다 「화면 순서」를 펼친 채로 설정을 연다 (메인 화면 아래 버튼) */
  orderSignal: number
  commute: CommutePrefs
  onSetCommute: (next: CommutePrefs) => void
  /** 내 체감 보정값(°C) */
  feelOffset: number
  onResetFeel: () => void
  /** 오늘·누적 방문자 수 (설정 맨 아래에도 표시) */
  visitors: VisitorCounts | null
  /** 날씨 배경 효과 설정 */
  motionEnabled: boolean
  reducedMotion: boolean
  onToggleMotion: () => void
}

export default function Settings({
  loc,
  favorites,
  homeId,
  onSetHome,
  notifyPlace,
  sectionOrder,
  onSetOrder,
  blockOrder,
  onSetBlocks,
  orderSignal,
  persona,
  onSetPersona,
  openSignal = 0,
  notifySignal = 0,
  commute,
  onSetCommute,
  feelOffset,
  onResetFeel,
  visitors,
  motionEnabled,
  reducedMotion,
  onToggleMotion,
}: Props) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (openSignal > 0) setOpen(true)
  }, [openSignal])
  const orderRef = useRef<HTMLDetailsElement>(null)
  const [toOrder, setToOrder] = useState(false)
  useEffect(() => {
    if (orderSignal === 0) return
    setOpen(true)
    setToOrder(true)
  }, [orderSignal])
  const cardOrder = sectionOrder.filter((k) => DETAIL_KEYS.includes(k))
  const [notify, setNotify] = useState<NotifyState | 'loading'>('loading')
  const [rain, setRain] = useState(false)
  const [alerts, setAlerts] = useState<Pick<PushAlerts, 'air' | 'temp'>>({ air: false, temp: false })
  const [inApp] = useState(() => detectInApp())
  // 안드로이드 앱(APK) 안: 홈 화면 위젯을 안내한다
  const [native] = useState(isNativeApp)
  const [widgets, setWidgets] = useState<{ pinSupported: boolean; count: number } | null>(null)
  useEffect(() => {
    if (open && native) widgetInfo().then(setWidgets)
  }, [open, native])
  // 설치 버튼은 브라우저가 나중에 이벤트를 줘야 생긴다 → 바뀌면 다시 읽는다
  const [install, setInstall] = useState<InstallHint>(installHint)
  useEffect(() => onInstallChange(() => setInstall(installHint())), [])
  const [busy, setBusy] = useState(false)
  // alert 은 패널을 닫은 한참 뒤에 맥락 없이 뜬다. 패널 안에 남는 문구로 알린다.
  const [notice, setNotice] = useState<string | null>(null)
  const [nightTime, setNightTime] = useState<string>(() => {
    try {
      return localStorage.getItem(NIGHT_KEY) ?? '2130'
    } catch {
      return '2130'
    }
  })
  const [morningTime, setMorningTime] = useState<string>(() => {
    try {
      return localStorage.getItem(MORNING_KEY) ?? '0730'
    } catch {
      return '0730'
    }
  })

  useEffect(() => {
    getNotifyState().then(setNotify)
    getRainAlert().then(setRain)
    getPushAlerts().then((a) => setAlerts({ air: a.air, temp: a.temp }))
  }, [notifySignal])

  async function testPush() {
    if (busy || notify !== 'on') return
    setBusy(true)
    setNotice(null)
    try {
      const r = await sendTestPush()
      setNotice(
        r === 'ok'
          ? '테스트 알림을 보냈어요. 몇 초 안에 도착하지 않으면 폰 알림 설정을 확인해주세요.'
          : r === 'too-soon'
            ? '방금 보냈어요. 1분 뒤에 다시 시도해주세요.'
            : r === 'no-sub'
              ? '이 기기의 알림 등록을 찾지 못했어요. 알림을 껐다가 다시 켜주세요.'
              : '테스트 알림을 보내지 못했어요. 잠시 후 다시 시도해주세요.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function toggleRain() {
    if (busy || notify !== 'on') return
    setBusy(true)
    setNotice(null)
    try {
      const next = !rain
      const r = await setRainAlert(next)
      if (r === 'ok') {
        setRain(next)
        trackEvent(next ? 'rain_alert_on' : 'rain_alert_off')
      } else if (r === 'no-sub') setNotice('날씨 알림을 먼저 켜주세요.')
      else setNotice('비 알림 설정을 저장하지 못했어요. 잠시 후 다시 시도해주세요.')
    } finally {
      setBusy(false)
    }
  }

  /** 말투·날씨 조건 저장. 알림을 안 켠 기기에서 말투만 바꾸는 것은 정상이다 */
  async function saveAlerts(next: PushAlerts): Promise<boolean> {
    setBusy(true)
    setNotice(null)
    try {
      const r = await setPushAlerts(next)
      if (r === 'failed') {
        setNotice('설정을 저장하지 못했어요. 잠시 후 다시 시도해주세요.')
        return false
      }
      return true
    } finally {
      setBusy(false)
    }
  }

  async function pickPersona(p: Persona) {
    if (busy || p === persona) return
    if (await saveAlerts({ persona: p, ...alerts })) {
      onSetPersona(p)
      trackEvent('persona_set', { persona: p })
    }
  }

  async function toggleAlert(key: 'air' | 'temp') {
    if (busy || notify !== 'on') return
    const next = { ...alerts, [key]: !alerts[key] }
    if (await saveAlerts({ persona, ...next })) setAlerts(next)
  }

  const panelRef = useRef<HTMLDivElement>(null)
  const openerRef = useRef<HTMLButtonElement>(null)
  // 진행 중에는 어떤 경로로도 닫지 않는다. 닫히면 결과 안내가 버려진다.
  const busyRef = useRef(false)
  busyRef.current = busy
  // 안드로이드 뒤로가기: 앱을 닫지 말고 설정만 닫는다 (저장 중이면 닫지 않는다 — Escape 와 같다)
  useBackClose(open, () => {
    if (!busyRef.current) setOpen(false)
  })

  // 열리면 패널로 포커스를 옮기고, Escape 로 닫는다. 닫으면 원래 버튼으로 복귀.
  useEffect(() => {
    if (!open) return
    const opener = openerRef.current
    panelRef.current?.focus()
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !busyRef.current) setOpen(false)
      // aria-modal 이어도 브라우저가 Tab 을 가둬 주지 않는다 → 시트 안에서만 돌게
      if (ev.key === 'Tab') {
        const root = panelRef.current
        if (!root) return
        const items = Array.from(
          root.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => {
          if (el.offsetParent === null) return false
          // 접힌 묶음 안의 버튼은 화면에 안 보이는데도 offsetParent 가 남아 있다 → 묶음 제목(summary)만 센다
          const d = el.closest('details')
          return !d || d.open || (el.tagName === 'SUMMARY' && el.parentElement === d)
        })
        if (items.length === 0) return
        const first = items[0]
        const last = items[items.length - 1]
        const active = document.activeElement
        if (ev.shiftKey && (active === first || active === root)) {
          ev.preventDefault()
          last.focus()
        } else if (!ev.shiftKey && active === last) {
          ev.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    // 시트가 화면보다 길어 안쪽을 스크롤하면 뒤 페이지까지 같이 밀렸다
    const root = document.documentElement
    const prevOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      root.style.overflow = prevOverflow
      setNotice(null)
      opener?.focus()
    }
  }, [open])

  // 메인 화면의 「화면 순서 바꾸기」로 열었으면 그 묶음을 펼쳐 바로 보이게 (위의 포커스 옮기기 다음에 돌아야 한다)
  useEffect(() => {
    const group = orderRef.current
    if (!open || !toOrder || !group) return
    setToOrder(false)
    group.open = true
    group.querySelector('summary')?.focus({ preventScroll: true })
    group.scrollIntoView({ block: 'start' })
  }, [open, toOrder])

  async function toggleNotify() {
    if (
      busy ||
      notify === 'loading' ||
      notify === 'unsupported' ||
      notify === 'needs-install' ||
      notify === 'blocked'
    )
      return
    setBusy(true)
    setNotice(null)
    try {
      if (notify === 'on') {
        const off = await disableNotify()
        // 못 껐으면 껐다고 표시하면 안 된다. 다음 날 아침에 또 알림이 온다.
        setNotify(off ? 'off' : await getNotifyState())
        if (off) {
          setRain(false)
          setAlerts({ air: false, temp: false })
          trackEvent('notify_off')
        }
        if (!off) setNotice('알림을 끄지 못했어요. 잠시 후 다시 시도해주세요.')
      } else {
        const r = await enableNotify(notifyPlace ?? FALLBACK_NOTIFY_PLACE, nightTime, morningTime)
        setNotify(r === 'ok' ? 'on' : await getNotifyState())
        if (r === 'ok') {
          trackEvent('notify_on', { source: 'settings' })
          // 새로 켜면 조건 알림도 함께 켜진다 → 스위치에 바로 보여준다
          getRainAlert().then(setRain)
          getPushAlerts().then((a) => setAlerts({ air: a.air, temp: a.temp }))
        }
        if (r === 'denied')
          setNotice('알림 권한이 필요해요. 브라우저 설정에서 알림을 허용해주세요.')
        else if (r === 'no-sw')
          setNotice('앱 준비가 아직 끝나지 않았어요. 새로고침한 뒤 다시 시도해주세요.')
        else if (r === 'save-failed')
          setNotice('알림 설정을 저장하지 못했어요. 잠시 후 다시 시도해주세요.')
        else if (r === 'save-unknown')
          setNotice('연결이 끊겨 저장 결과를 확인하지 못했어요. 연결된 뒤 한 번 더 확인해주세요.')
      }
    } finally {
      setBusy(false)
    }
  }

  async function pickTime(kind: 'morning' | 'night', v: string) {
    const prev = kind === 'morning' ? morningTime : nightTime
    const nextMorning = kind === 'morning' ? v : morningTime
    const nextNight = kind === 'night' ? v : nightTime
    if (kind === 'morning') setMorningTime(v)
    else setNightTime(v)
    try {
      localStorage.setItem(kind === 'morning' ? MORNING_KEY : NIGHT_KEY, v)
    } catch {
      // 무시
    }
    // 이미 켜져 있으면 새 시간으로 재등록. 실패하면 화면도 원래 시간으로 되돌린다.
    if (notify === 'on' && !busy) {
      setBusy(true)
      setNotice(null)
      try {
        const r = await enableNotify(notifyPlace ?? FALLBACK_NOTIFY_PLACE, nextNight, nextMorning)
        if (r === 'save-unknown') {
          // 서버에 닿았는지 모르는 상태다. 되돌리면 서버와 반대로 어긋날 수 있으니 그대로 둔다.
          setNotify(await getNotifyState())
          setNotice('연결이 끊겨 저장 결과를 확인하지 못했어요. 연결된 뒤 시간을 한 번 더 확인해주세요.')
        } else if (r !== 'ok') {
          if (kind === 'morning') setMorningTime(prev)
          else setNightTime(prev)
          try {
            localStorage.setItem(kind === 'morning' ? MORNING_KEY : NIGHT_KEY, prev)
          } catch {
            // 무시
          }
          // 저장이 실패하면서 구독까지 풀렸을 수 있다. 토글이 켜진 척하지 않도록 다시 읽는다.
          setNotify(await getNotifyState())
          setNotice('알림 시간을 저장하지 못했어요. 이전 시간으로 되돌렸습니다.')
        }
      } finally {
        setBusy(false)
      }
    }
  }

  return (
    <>
      <button ref={openerRef} type="button" className="gear" aria-label="설정" onClick={() => setOpen(true)}>
        <GearSix size={20} weight="bold" aria-hidden />
      </button>
      {open &&
        createPortal(
          <div
            className="settings-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget && !busy) setOpen(false)
            }}
          >
          <div
            ref={panelRef}
            className="settings-panel"
            role="dialog"
            aria-modal="true"
            aria-label="설정"
            tabIndex={-1}
          >
            <div className="settings-head">
              <h2 className="settings-title">설정</h2>
              <button
                type="button"
                className="promo-x"
                aria-label="닫기"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                <X size={20} weight="bold" aria-hidden />
              </button>
            </div>

            {native && (
              <div className="settings-sec">
                <h3 className="settings-sec-title"><House size={19} weight="duotone" aria-hidden /> 홈 화면 위젯</h3>
                <p className="muted small notify-desc">
                  앱을 열지 않아도 지금 기온과 어제 이맘때와의 차이를 홈 화면에서 볼 수 있어요. 위젯은 이 앱에서
                  마지막으로 본 동네({loc.label})를 30분마다 새로 받아와요.
                  {widgets && widgets.count > 0 ? ` 지금 홈 화면에 ${widgets.count}개 있어요.` : ''}
                </p>
                {widgets?.pinSupported === false ? (
                  <p className="muted small notify-desc">{WIDGET_HOWTO}</p>
                ) : (
                  <button
                    type="button"
                    className="order-reset test-push"
                    onClick={async () => {
                      const ok = await pinWidget()
                      trackEvent('widget_pin', { ok })
                      if (!ok) setNotice(WIDGET_HOWTO)
                    }}
                  >
                    홈 화면에 위젯 추가
                  </button>
                )}
              </div>
            )}

            <div className="settings-sec">
              <h3 className="settings-sec-title"><Bell size={19} weight="duotone" aria-hidden /> 날씨 알림</h3>
              {/* 앱(APK) 안: 웹뷰는 웹 푸시를 못 받는다 → 앱이 직접 알림 (AppNotifySection). 웹: 웹 푸시 */}
              {native ? (
                <AppNotifySection notifyPlace={notifyPlace} persona={persona} open={open} />
              ) : (
              <>
              <div className="notify-row">
                <div>
                  <p className="muted small notify-desc">
                    아침엔 오늘 브리핑, 밤엔 내일 준비물을 알려드려요.
                    {` 기준 지역: ${notifyPlaceName(notifyPlace)}.`}
                    {notifyPlace ? '' : ' 기본 지역을 정하면 내 동네로 바뀌어요.'}
                    {/* 앱 안 브라우저에서는 "지원 안 됨"보다 "어디서 열면 되는지"가 필요하다 */}
                    {inApp && (notify === 'unsupported' || notify === 'needs-install')
                      ? ` ${inApp.name} 안에서는 알림을 받을 수 없어요. 기본 브라우저(크롬·사파리)에서 열어주세요.`
                      : ''}
                    {!inApp && notify === 'unsupported' ? ' 이 브라우저에서는 지원되지 않아요.' : ''}
                    {notify === 'blocked' ? ' 지금은 브라우저가 알림을 막고 있어요 — 주소창 옆 자물쇠에서 허용해 주세요.' : ''}
                    {!inApp && notify === 'needs-install'
                      ? ' 아이폰은 공유 버튼에서 홈 화면에 추가한 뒤 알림을 켤 수 있어요.'
                      : ''}
                  </p>
                  {inApp && (notify === 'unsupported' || notify === 'needs-install') && (
                    <button
                      type="button"
                      className="order-reset test-push"
                      onClick={() => {
                        if (!openInBrowser(inApp)) setNotice('화면 오른쪽 위·아래의 ⋯ 메뉴에서 「Safari로 열기」를 눌러주세요.')
                      }}
                    >
                      기본 브라우저로 열기
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className={`notify-toggle ${notify === 'on' ? 'on' : ''}`}
                  role="switch"
                  aria-checked={notify === 'on'}
                  onClick={toggleNotify}
                  disabled={
                    busy ||
                    notify === 'loading' ||
                    notify === 'unsupported' ||
                    notify === 'needs-install' ||
                    notify === 'blocked'
                  }
                  aria-label={notify === 'on' ? '알림 끄기' : '알림 켜기'}
                >
                  <span className="notify-knob" />
                </button>
              </div>
              {notice && (
                <p className="muted small notify-desc notice" role="alert">
                  {notice}
                </p>
              )}
              {/* 앱(APK) 안은 위 AppNotifySection 이 맡는다 */}
              {!native && (
              <>
              <div className="night-row">
                <span className="muted small settings-time-label"><Sun size={16} weight="duotone" aria-hidden /> 아침 브리핑 시간</span>
                <div className="night-times">
                  {MORNING_TIMES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={`night-chip ${morningTime === v ? 'on' : ''}`}
                      aria-pressed={morningTime === v}
                      onClick={() => pickTime('morning', v)}
                      disabled={busy}
                    >
                      {fmt(v)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="night-row">
                <span className="muted small settings-time-label"><Moon size={16} weight="duotone" aria-hidden /> 내일 준비 알림 시간</span>
                <div className="night-times">
                  {NIGHT_TIMES.map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={`night-chip ${nightTime === v ? 'on' : ''}`}
                      aria-pressed={nightTime === v}
                      onClick={() => pickTime('night', v)}
                      disabled={busy}
                    >
                      {fmt(v)}
                    </button>
                  ))}
                </div>
              </div>
              {notify === 'on' && (
                <button type="button" className="order-reset test-push" onClick={testPush} disabled={busy}>
                  <Bell size={16} aria-hidden /> 테스트 알림 보내기
                </button>
              )}
              <div className="notify-row rain-row">
                <div>
                  <h4 className="settings-sub-title"><Umbrella size={18} weight="duotone" aria-hidden /> 비 시작 알림</h4>
                  <p className="muted small notify-desc">
                    한 시간 안에 비가 시작될 것 같으면 알려드려요. 07~22시에만, 6시간에 한 번까지.
                    기상청 초단기예보 기준이라 국내에서만 동작해요.
                    {notify !== 'on' ? ' 위의 날씨 알림을 먼저 켜주세요.' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  className={`notify-toggle ${rain && notify === 'on' ? 'on' : ''}`}
                  onClick={toggleRain}
                  disabled={busy || notify !== 'on'}
                  aria-label={rain ? '비 시작 알림 끄기' : '비 시작 알림 켜기'}
                  role="switch"
                  aria-checked={rain && notify === 'on'}
                >
                  <span className="notify-knob" />
                </button>
              </div>
              <div className="notify-row rain-row">
                <div>
                  <h4 className="settings-sub-title"><Leaf size={18} weight="duotone" aria-hidden /> 미세먼지 나쁨 알림</h4>
                  <p className="muted small notify-desc">지금 나쁨 이상이면 하루 한 번.</p>
                </div>
                <button
                  type="button"
                  className={`notify-toggle ${alerts.air && notify === 'on' ? 'on' : ''}`}
                  onClick={() => toggleAlert('air')}
                  disabled={busy || notify !== 'on'}
                  aria-label={alerts.air ? '미세먼지 나쁨 알림 끄기' : '미세먼지 나쁨 알림 켜기'}
                  role="switch"
                  aria-checked={alerts.air && notify === 'on'}
                >
                  <span className="notify-knob" />
                </button>
              </div>
              <div className="notify-row rain-row">
                <div>
                  <h4 className="settings-sub-title"><ThermometerHot size={18} weight="duotone" aria-hidden /> 폭염·한파 알림</h4>
                  <p className="muted small notify-desc">낮 최고 33° 이상이나 아침 최저 -5° 이하면 하루 한 번.</p>
                </div>
                <button
                  type="button"
                  className={`notify-toggle ${alerts.temp && notify === 'on' ? 'on' : ''}`}
                  onClick={() => toggleAlert('temp')}
                  disabled={busy || notify !== 'on'}
                  aria-label={alerts.temp ? '폭염·한파 알림 끄기' : '폭염·한파 알림 켜기'}
                  role="switch"
                  aria-checked={alerts.temp && notify === 'on'}
                >
                  <span className="notify-knob" />
                </button>
              </div>
              </>
              )}
              </>
              )}
              <div className="persona-sec">
                <h4 className="settings-sub-title"><ChatCircleText size={18} weight="duotone" aria-hidden /> 앱 말투</h4>
                <div className="persona-row" role="radiogroup" aria-label="앱 말투">
                  {PERSONAS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={persona === p.id}
                      className={`persona-chip ${persona === p.id ? 'on' : ''}`}
                      onClick={() => pickPersona(p.id)}
                      disabled={busy}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <p className="persona-preview">“{say(persona, 'umbrella')}”</p>
                <p className="muted small notify-desc">앱 화면과 알림 전체가 이 말투로 바뀌어요.{persona === 'grandma' ? ' 거친 말이 섞여 있어요.' : ''}</p>
              </div>
            </div>

            {/* 웹에서는 알림·말투를 먼저 보이고 앱 받기는 설치 안내 옆으로 (예전엔 설정 맨 위였다) */}
            {showApkDownload() && (
              <div className="settings-sec">
                <h3 className="settings-sec-title"><House size={19} weight="duotone" aria-hidden /> 홈 화면 위젯 (안드로이드 앱)</h3>
                <p className="muted small notify-desc">
                  앱을 설치하면 홈 화면에 지금 기온과 어제 이맘때와의 차이를 띄워 둘 수 있어요. 받은 파일을 열고
                  「출처를 알 수 없는 앱」을 허용하면 설치돼요.
                </p>
                <a
                  className="order-reset test-push"
                  href={APK_URL}
                  onClick={() => trackEvent('apk_download', { from: 'settings' })}
                >
                  안드로이드 앱 받기
                </a>
              </div>
            )}

            {install !== 'installed' && install !== 'none' && (
              <div className="settings-sec install-sec">
                <h3 className="settings-sec-title"><DeviceMobile size={19} aria-hidden /> 앱처럼 설치하기</h3>
                {install === 'button' ? (
                  <>
                    <p className="muted small notify-desc">
                      홈 화면에 추가하면 주소 없이 바로 열리고, 화면이 더 넓게 보여요.
                    </p>
                    <button
                      type="button"
                      className="order-reset test-push"
                      onClick={async () => {
                        const r = await promptInstall()
                        if (r === 'accepted') setNotice('설치했어요! 홈 화면에서 열어보세요.')
                      }}
                    >
                      홈 화면에 설치
                    </button>
                  </>
                ) : (
                  <ol className="install-steps muted small">
                    <li>
                      Safari 아래의 <ShareFat size={14} weight="bold" aria-hidden /> 공유 버튼을 누르세요
                    </li>
                    <li>「홈 화면에 추가」를 고르세요</li>
                    <li>홈 화면의 아이콘으로 열면 알림도 받을 수 있어요</li>
                  </ol>
                )}
              </div>
            )}

            <details className="settings-sec settings-group">
              <summary className="settings-sec-title"><Clock size={19} weight="duotone" aria-hidden /> 출퇴근 시간 <small>{commute.on ? `${commute.am}시 · ${commute.pm}시` : '꺼짐'}</small></summary>
              <div className="notify-row">
                <div>
                  <p className="muted small notify-desc">
                    "어제와 비교하면" 카드에 출근·퇴근 시각의 기온을 하루 전과 비교해 보여드려요.
                  </p>
                </div>
                <button
                  type="button"
                  className={`notify-toggle ${commute.on ? 'on' : ''}`}
                  onClick={() => onSetCommute({ ...commute, on: !commute.on })}
                  aria-label={commute.on ? '출퇴근 비교 끄기' : '출퇴근 비교 켜기'}
                  role="switch"
                  aria-checked={commute.on}
                >
                  <span className="notify-knob" />
                </button>
              </div>
              {commute.on && (
                <>
                  <div className="night-row">
                    <span className="muted small">출근</span>
                    <div className="night-times">
                      {AM_HOURS.map((h) => (
                        <button
                          key={h}
                          type="button"
                          className={`night-chip ${commute.am === h ? 'on' : ''}`}
                          aria-pressed={commute.am === h}
                          onClick={() => onSetCommute({ ...commute, am: h })}
                        >
                          {h}시
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="night-row">
                    <span className="muted small">퇴근</span>
                    <div className="night-times">
                      {PM_HOURS.map((h) => (
                        <button
                          key={h}
                          type="button"
                          className={`night-chip ${commute.pm === h ? 'on' : ''}`}
                          aria-pressed={commute.pm === h}
                          onClick={() => onSetCommute({ ...commute, pm: h })}
                        >
                          {h}시
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </details>

            <details className="settings-sec settings-group">
              <summary className="settings-sec-title"><TShirt size={19} weight="duotone" aria-hidden /> 내 체감 보정 <small>{feelLabel(feelOffset) ? '보정 중' : '보정 없음'}</small></summary>
              <p className="muted small notify-desc">
                "어제 어땠어요?"에 답하면 옷차림 추천이 내 체감에 맞게 조금씩 옮겨가요. 이 기기에만 저장돼요.
                {' '}
                지금: {feelLabel(feelOffset) ?? '보정 없음'}
              </p>
              {Math.abs(feelOffset) >= 0.5 && (
                <button type="button" className="order-reset" onClick={onResetFeel}>
                  보정 초기화
                </button>
              )}
            </details>

            <details className="settings-sec settings-group">
              <summary className="settings-sec-title"><House size={19} weight="duotone" aria-hidden /> 처음 열 때 보여줄 지역</summary>
              <p className="muted small notify-desc">앱을 켜면 이 지역 날씨부터 보여드려요. 날씨 알림(아침·밤 브리핑)도 이 지역 기준이에요.</p>
              <div className="night-times">
                <button
                  type="button"
                  className={`night-chip ${homeId === 'current' ? 'on' : ''}`}
                  aria-pressed={homeId === 'current'}
                  onClick={() => onSetHome('current')}
                >
                  <MapPin size={15} aria-hidden /> 현재 위치
                </button>
                {favorites.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`night-chip ${homeId === f.id ? 'on' : ''}`}
                    aria-pressed={homeId === f.id}
                    onClick={() => onSetHome(f.id)}
                  >
                    <Star size={15} aria-hidden /> {f.name}
                  </button>
                ))}
              </div>
            </details>

            <details className="settings-sec settings-group order-group" ref={orderRef}>
              <summary className="settings-sec-title"><PuzzlePiece size={19} weight="duotone" aria-hidden /> 화면 순서</summary>
              <p className="muted small notify-desc">
                왼쪽 점을 잡고 끌거나 화살표를 누르면 메인 화면 순서가 바로 바뀌어요. 근처에 카메라가 없는 동네에서는 CCTV가 안 보여요.
              </p>
              <OrderList items={blockOrder} labels={BLOCK_LABEL} onMove={(from, to) => onSetBlocks(moveItem(blockOrder, from, to))} />
              <h3 className="settings-sub-title order-sub">‘날씨의 디테일’ 안의 순서</h3>
              <OrderList items={cardOrder} labels={SECTION_LABEL} onMove={(from, to) => onSetOrder(moveDetailSection(sectionOrder, from, to))} />
              <button
                type="button"
                className="order-reset"
                onClick={() => {
                  onSetBlocks([...DEFAULT_BLOCKS])
                  onSetOrder([...DEFAULT_ORDER])
                }}
              >
                모두 기본 순서로
              </button>
            </details>

            <details className="settings-sec settings-group">
              <summary className="settings-sec-title">
                <Palette size={19} weight="duotone" aria-hidden /> 화면 스타일{' '}
                <small>{reducedMotion ? '동작 줄이기' : motionEnabled ? '배경 효과 켜짐' : '배경 효과 꺼짐'}</small>
              </summary>
              <div className="settings-style-note">
                <div className="settings-style-swatches" aria-hidden><i /><i /><i /></div>
                날씨에 맞는 하늘 사진과 구름·비·눈·바람 효과가 첫 화면 배경에 깔려요.
              </div>
              <button
                type="button"
                className="order-reset"
                disabled={reducedMotion}
                aria-pressed={motionEnabled && !reducedMotion}
                onClick={onToggleMotion}
              >
                {reducedMotion
                  ? '기기 동작 줄이기 설정으로 꺼져 있어요'
                  : motionEnabled
                    ? '배경 효과 끄기'
                    : '배경 효과 켜기'}
              </button>
            </details>
            <p className="muted small settings-foot">
              방문자 Today {visitors?.today.toLocaleString('ko-KR') ?? '–'} · Total {visitors?.total.toLocaleString('ko-KR') ?? '–'}
            </p>
          </div>
        </div>,
          document.body,
        )}
    </>
  )
}
