// 시간대별 기온·강수 — 지금부터 3시간 간격으로 받아 둔 예보 끝(약 7일)까지.
// 한 화면에는 15시간쯤 보이고, 좌우로 밀면 뒷날이 이어진다.
// 예보는 코랄 실선, 하루 전은 슬레이트 점선. 높은 구간은 빨강, 낮은 구간은 파랑.
import { useEffect, useId, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { CaretRight } from '../icons'
import { codeLabel } from '../lib/compare'
import type { WeatherData } from '../lib/weather'
import { iconTone, weatherIcon } from '../lib/weatherIcon'
import { trackEvent } from '../lib/track'
import DeltaPill from './DeltaPill'
import { temperatureBands } from '../lib/chartBands'
import { RAIN_MIN_MM, columnPrecip, hourlyColumns, laneNote, mm } from '../lib/rainLane'

interface Props {
  wx: WeatherData
  embedded?: boolean
  /** 기상청 실황 — 지금 비가 오는지(관측). 예보 양이 0이어도 관측이 비면 "지금 비"로 보여준다. 국외·실패면 null */
  observed?: { raining: boolean; rn1: number | null; snow?: boolean } | null
}

/** 시간 간격 모드 (1시간 / 3시간) */
type StepMode = '1h' | '3h'
const STEP_KEY = 'eojeboda:hourlyStep'
function loadStepMode(): StepMode {
  try {
    return localStorage.getItem(STEP_KEY) === '3h' ? '3h' : '1h'
  } catch {
    return '1h'
  }
}
/** 한 칸 폭(px). 375 폭 카드에서 6칸이 보이도록 */
const COL = 52
const CHART_H = 96
const PAD_Y = 12
/** "비" 줄 높이 — 막대(아래 BAR_H) + 위에 예상 강수량 글자 */
const RAIN_H = 30
const BAR_H = 15
/** 비가 이만큼(칸) 넘게 떨어져 있으면 빈 "비" 줄에 "다음 비" 안내를 쓴다 (글자가 들어갈 자리) */
const NEXT_NOTE_MIN_COLS = 5
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

function dayLabel(t: Date, today: Date): string {
  const a = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const b = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())
  const diff = Math.round((b - a) / 86_400_000)
  const md = `${t.getMonth() + 1}.${t.getDate()} ${WEEKDAYS[t.getDay()]}`
  if (diff === 0) return '오늘'
  if (diff === 1) return `내일 ${md}`
  if (diff === 2) return `모레 ${md}`
  return md
}

export default function HourlyCard({ wx, embedded = false, observed = null }: Props) {
  const rainId = `hourly-rain-${useId().replace(/:/g, '')}`
  const { time, temp, precip, code, prob: probAll } = wx.hourly
  const scrollRef = useRef<HTMLDivElement>(null)
  const [atEnd, setAtEnd] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [scrollbarHeight, setScrollbarHeight] = useState(0)
  const [stepMode, setStepMode] = useState<StepMode>(loadStepMode)
  const [pickedCol, setPickedCol] = useState<number | null>(null)
  /** 지금 화면에 보이는 칸 [처음, 끝) — 세로 범위를 이 구간에 맞춘다 */
  const [view, setView] = useState<[number, number]>([0, 7])

  function changeStep(next: StepMode) {
    if (next === stepMode) return
    setStepMode(next)
    setPickedCol(null)
    try {
      localStorage.setItem(STEP_KEY, next)
    } catch {
      // 저장소가 막힌 환경은 무시
    }
    scrollRef.current?.scrollTo({ left: 0 })
  }

  // 끝에 닿았는지(오른쪽 흐림·버튼 숨김), 한 번이라도 밀어 봤는지(안내 숨김)
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onScroll = () => {
      setScrollbarHeight(el.offsetHeight - el.clientHeight)
      setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4)
      const from = Math.floor(el.scrollLeft / COL)
      const to = Math.ceil((el.scrollLeft + el.clientWidth) / COL)
      setView((v) => (v[0] === from && v[1] === to ? v : [from, to]))
      if (el.scrollLeft > 8) {
        setScrolled((was) => {
          if (!was) trackEvent('hourly_scroll')
          return true
        })
      }
    }
    onScroll()
    el.addEventListener('scroll', onScroll, { passive: true })
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onScroll)
    resizeObserver?.observe(el)
    return () => { el.removeEventListener('scroll', onScroll); resizeObserver?.disconnect() }
  }, [wx])

  // 마우스로도 끌어서 넘길 수 있게 (터치는 브라우저 기본 가로 스크롤)
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > 3) d.moved = true
    e.currentTarget.scrollLeft = d.left - dx
  }
  const endDrag = () => {
    drag.current = null
  }

  // 기기 시간이 아니라 해당 지역 현지 시각 기준 (다른 시간대 즐겨찾기 대응)
  const start = 24 + wx.nowHourLocal
  const stepH = stepMode === '1h' ? 1 : 3
  const { idx, spans } = hourlyColumns(temp, start, stepMode === '1h' ? temp.length : 0, stepH)
  if (idx.length < 6) return null

  const n = idx.length
  const firstN = Math.min(stepMode === '1h' ? 12 : 6, n)
  const tNow = idx.map((i) => temp[i])
  const tPrev = idx.map((i) => temp[i - 24])
  // 칸마다 해당 칸이 덮는 시간(1시간 또는 3시간) 동안의 예상 강수량 (lib/rainLane)
  const pr = columnPrecip(precip, idx, spans)
  const anyRainAmount = pr.some((p) => p >= RAIN_MIN_MM)
  // 강수확률(%): 예전 캐시에는 없을 수 있다. 30% 미만은 잡음이라 안 보여준다.
  const prob = idx.map((i) => probAll?.[i] ?? null)
  const anyProb = prob.some((p) => p !== null && p >= 30)
  // 그래프 아래 강수 안내: 지금 관측된 비 > 비 올 수 있어요(확률↑·양 0) > 다음 비 (lib/rainLane)
  const note = laneNote(pr, prob, observed, firstN, NEXT_NOTE_MIN_COLS)
  const dates = idx.map((i) => new Date(time[i]))
  // 문자열의 시(HH)를 그대로 읽어 서머타임 전환일에도 현지 시각이 어긋나지 않게 한다
  const hours = idx.map((i) => Number(time[i].slice(11, 13)))
  const labels = idx.map((i) => codeLabel(code?.[i] ?? wx.nowCode).label)
  // "지금" 칸 그림도 관측을 따른다 — 예보가 맑음이어도 지금 비가 오면 비 (위 날씨 카드와 같게)
  if (observed?.raining) labels[0] = observed.snow ? '눈' : '비'
  const firstDay = dates[0]
  /** 새 날이 시작되는 칸 (첫 칸 포함) */
  const dayStarts = idx.map((_, k) => k === 0 || dates[k].getDate() !== dates[k - 1].getDate())

  // 세로 범위는 화면에 보이는 칸(+양옆 한 칸)만으로 — 8일 전체로 잡으면 오늘 몇 도 차이가 납작한 선이 됐다.
  // 밀면 범위가 따라 바뀐다. 화면 밖 칸은 그래프 위아래로 나가도 보이지 않는다(svg 가 잘라 낸다).
  const v0 = Math.max(0, Math.min(view[0] - 1, n - 2))
  const v1 = Math.min(n, Math.max(view[1] + 1, v0 + 2))
  const all = [...tNow.slice(v0, v1), ...tPrev.slice(v0, v1)]
  const lo = Math.floor(Math.min(...all)) - 1
  const hi = Math.ceil(Math.max(...all)) + 1
  const span = Math.max(hi - lo, 4)
  const totalW = n * COL
  const x = (k: number) => (k + 0.5) * COL
  const y = (t: number) => PAD_Y + (1 - (t - lo) / span) * CHART_H

  const line = (arr: number[]) =>
    arr.map((t, k) => `${k === 0 ? 'M' : 'L'}${x(k).toFixed(1)} ${y(t).toFixed(1)}`).join(' ')

  const bands = temperatureBands(tNow, tPrev, x, y)

  const maxP = Math.max(...pr, 1)
  const rainTop = PAD_Y * 2 + CHART_H
  // 비가 없으면 강수 막대 자리를 비워 두지 않는다
  const svgH = rainTop + (anyRainAmount ? RAIN_H : 0)
  // 날짜별로 칸을 묶는다 — 묶음 안에서 날짜 표시가 왼쪽에 붙어(sticky) 밀어도 지금 보는 날이 보인다
  const groups: number[][] = []
  dayStarts.forEach((s, k) => (s ? groups.push([k]) : groups[groups.length - 1].push(k)))

  // 첫 화면 요약 — 1시간 모드는 12시간, 3시간 모드는 15시간에서 가장 많이 나온 날씨
  const firstSpanH = stepMode === '1h' ? firstN : (firstN - 1) * stepH
  const summary = (() => {
    const rainy = pr.slice(0, firstN).findIndex((p, k) => p >= 0.5 && k > 0)
    if (rainy > 0) return `${hours[rainy]}시쯤 비가 올 수 있어요`
    const counts = new Map<string, number>()
    for (const l of labels.slice(0, firstN)) counts.set(l, (counts.get(l) ?? 0) + 1)
    const main = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]
    return `앞으로 ${firstSpanH}시간 ${main.startsWith('대체로') ? main : `대체로 ${main}`}`
  })()
  const days = dayStarts.filter(Boolean).length
  const Heading = embedded ? 'h3' : 'h2'

  return (
    <section className={`${embedded ? 'hourly-embedded' : 'card'} hourly-card`}>
      <div className="hourly-head">
        <Heading className="section-title">시간대별 기온·강수</Heading>
        <div className="hs-step-toggle" role="group" aria-label="시간 간격 선택">
          <button
            type="button"
            className={`hs-step-btn ${stepMode === '1h' ? 'active' : ''}`}
            aria-pressed={stepMode === '1h'}
            onClick={() => changeStep('1h')}
          >
            1시간
          </button>
          <button
            type="button"
            className={`hs-step-btn ${stepMode === '3h' ? 'active' : ''}`}
            aria-pressed={stepMode === '3h'}
            onClick={() => changeStep('3h')}
          >
            3시간
          </button>
        </div>
        {!atEnd && (
          <button
            type="button"
            className="hs-more"
            onClick={() => scrollRef.current?.scrollBy({ left: scrollRef.current.clientWidth * 0.9, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}
          >
            {scrolled ? '다음' : `${days}일치 보기`} <CaretRight size={13} weight="bold" aria-hidden />
          </button>
        )}
      </div>
      <div className="hs-legend" aria-hidden>
        <span>
          <i className="hl today" /> 예보
        </span>
        <span>
          <i className="hl yest" /> 하루 전
        </span>
        <span>
          <i className="hl band warm" /> 더 따뜻
        </span>
        <span>
          <i className="hl band cold" /> 더 쌀쌀
        </span>
      </div>

      <div className="hs-plot">
      <div className="hs-axis" style={{ height: svgH, marginBottom: 6 + scrollbarHeight }} aria-hidden="true">
        {[0, .5, 1].map(f => <span key={f} style={{ top: PAD_Y + f * CHART_H }}>{Number((lo + (1 - f) * span).toFixed(1))}°</span>)}
        {anyRainAmount && <small style={{ top: rainTop + RAIN_H - BAR_H / 2 }}>비</small>}
      </div>
      <div
        ref={scrollRef}
        className={`hourly-scroll ${atEnd ? 'at-end' : ''}`}
        tabIndex={0}
        role="region"
        aria-label={`시간대별 기온과 강수, ${days}일치. 옆으로 밀어서 더 보기`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="hs-inner" style={{ width: totalW }}>
          <div className="hs-cols" aria-hidden>
            {groups.map((g) => (
              <div className="hs-group" key={idx[g[0]]}>
                <span className="hs-day">{dayLabel(dates[g[0]], firstDay)}</span>
                <div className="hs-group-cols">
                  {g.map((k) => {
                    const day = hours[k] >= 6 && hours[k] < 19
                    const Icon = weatherIcon(labels[k], day)
                    const d = Math.round(tNow[k] - tPrev[k])
                    return (
                      <div
                        className={`hs-col hs-col-btn ${k === 0 ? 'hs-current' : ''} ${pickedCol === k ? 'picked' : ''}`}
                        key={idx[k]}
                        style={{ width: COL }}
                        onClick={() => {
                          if (drag.current?.moved) return
                          setPickedCol((cur) => (cur === k ? null : k))
                        }}
                      >
                        <span className="hs-hour">{k === 0 ? '지금' : `${hours[k]}시`}</span>
                        <Icon size={22} weight="duotone" className={`wic-${iconTone(labels[k], day)}`} />
                        <strong className="hs-temp">{Math.round(tNow[k])}°</strong>
                        <span className={`hs-delta ${d > 0 ? 'warm' : d < 0 ? 'cold' : 'same'}`}>
                          <DeltaPill delta={d} compact sameText="0°" />
                        </span>
                        {anyProb && (
                          <small className="hs-prob">{prob[k] !== null && prob[k]! >= 30 ? `${prob[k]}%` : '\u00a0'}</small>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
          <svg width={totalW} height={svgH} viewBox={`0 0 ${totalW} ${svgH}`} className="hs-svg" aria-hidden>
            <defs>
              <linearGradient id={rainId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#81c2f2" /><stop offset="1" stopColor="#1971c2" />
              </linearGradient>
            </defs>
            {[0, .25, .5, .75, 1].map((f) => <line key={f} x1={0} x2={totalW} y1={PAD_Y + f * CHART_H} y2={PAD_Y + f * CHART_H} className="hs-grid" />)}
            {/* 날짜 경계 */}
            {dayStarts.map((s, k) =>
              s && k > 0 ? <line key={`dv${k}`} x1={k * COL} y1={0} x2={k * COL} y2={svgH} className="hs-daysep" /> : null,
            )}
            {bands.map((b, k) => (
              <path key={`b${k}`} d={b.d} className={`hs-band ${b.cls}`} />
            ))}
            <path d={line(tPrev)} className="hs-line-halo" />
            <path d={line(tPrev)} className="hs-line prev" />
            <path d={line(tNow)} className="hs-line-halo now" />
            <path d={line(tNow)} className="hs-line now" />
            {tNow.map((t, k) => (
              <circle key={`c${k}`} cx={x(k)} cy={y(t)} r={k === 0 ? 4.5 : 2.6} className={k === 0 ? 'hs-dot first' : 'hs-dot'} />
            ))}
            {/* "비" 줄: 바닥 기준선 + 막대 + 위에 예상 강수량(3시간 합) */}
            {anyRainAmount && <line x1={0} x2={totalW} y1={rainTop + RAIN_H - 0.5} y2={rainTop + RAIN_H - 0.5} className="hs-grid" />}
            {pr.map((p, k) => {
              if (p < RAIN_MIN_MM) return null
              const h = Math.max(Math.min(p / maxP, 1) * BAR_H, 2)
              const top = rainTop + RAIN_H - h
              return (
                <g key={`p${k}`}>
                  <rect x={x(k) - 10} y={top} width={20} height={h} rx={2} className="hs-rainbar" style={{ fill: `url(#${rainId})` }} />
                  <text x={x(k)} y={top - 3} className="hs-rainamt">{mm(p)}</text>
                </g>
              )
            })}
          </svg>
        </div>
      </div>
      </div>

      {pickedCol !== null && pickedCol < n && (
        <div className="hs-pick-detail" role="status">
          <strong>{pickedCol === 0 ? '지금' : `${dayLabel(dates[pickedCol], firstDay)} ${hours[pickedCol]}시`}</strong>
          <span>{labels[pickedCol]}</span>
          <span>
            {Math.round(tNow[pickedCol])}° (어제 {Math.round(tPrev[pickedCol])}°)
          </span>
          {prob[pickedCol] !== null && <span>강수확률 {prob[pickedCol]}%</span>}
          {pr[pickedCol] >= RAIN_MIN_MM && <span>{spans[pickedCol]}시간 강수량 {mm(pr[pickedCol])}</span>}
        </div>
      )}
      {note && (
        <p className="hs-rain-note">
          {note.kind === 'now'
            ? `지금 ${observed?.snow ? '눈' : '비'} 와요 · 기상청 관측${note.mm !== null ? ` (최근 1시간 ${mm(note.mm)})` : ''}`
            : note.kind === 'chance'
              ? `비 올 수 있어요 · 최대 ${note.prob}% (예보 양은 0.1mm 미만)`
              : `다음 비 → ${dayLabel(dates[note.k], firstDay)} ${hours[note.k]}시쯤부터 약 ${mm(note.total)}`}
        </p>
      )}
      <div className="hourly-foot muted small">{summary}</div>
      <table className="sr-only">
        <caption>시간대별 예보. 코랄 실선은 예보, 슬레이트 점선은 하루 전 같은 시각이며, 더 따뜻한 구간은 빨강, 더 쌀쌀한 구간은 파랑입니다.</caption>
        <thead><tr><th>시각</th><th>날씨</th><th>기온</th><th>하루 전</th><th>강수확률</th><th>강수량</th></tr></thead>
        <tbody>{idx.map((i, k) => <tr key={i}><th>{time[i].replace('T', ' ')}</th><td>{labels[k]}</td><td>{Math.round(tNow[k])}도</td><td>{Math.round(tPrev[k])}도</td><td>{prob[k] === null ? '정보 없음' : `${prob[k]}%`}</td><td>{mm(pr[k])}</td></tr>)}</tbody>
      </table>
    </section>
  )
}
