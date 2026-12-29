// 메인 화면 — 상태는 lib/use*.ts 훅, 화면 값 계산은 lib/appView.ts, 큰 덩어리는 components/ 에 있다.
// 여기서는 그것들을 이어 붙이고 화면 순서만 정한다.
import { Fragment, Suspense, lazy, useEffect, useState } from 'react'
import { ArrowUp, ArrowsDownUp, Drop, DownloadSimple, ShareNetwork, Star, WifiSlash } from './icons'
import { buildAppView } from './lib/appView'
import { loadBlocks, saveBlocks, type BlockKey } from './lib/blocks'
import { GRADE_LABEL } from './lib/air'
import { themeClass } from './lib/compare'
import { loadCommute, saveCommute, type CommutePrefs } from './lib/commute'
import { answeredToday, loadFeel, resetFeel, voteFeel, type FeelVote } from './lib/feel'
import { buildGlance } from './lib/glance'
import { detectInApp } from './lib/inapp'
import { jumpTo } from './lib/jumpTo'
import { APK_URL, showApkDownload } from './lib/nativeWidget'
import type { Place } from './lib/places'
import { loadOrder, saveOrder, type SectionKey } from './lib/sections'
import { themeMetaColor } from './lib/themeColor'
import { fetchVisitorCounts, trackEvent, type VisitorCounts } from './lib/track'
import { fmtClock } from './lib/units'
import { useNotifySetup } from './lib/useNotifySetup'
import { usePlaceExtras, useRadarWarmup } from './lib/usePlaceExtras'
import { usePlaces } from './lib/usePlaces'
import { useShowTop } from './lib/useShowTop'
import { usePullRefresh } from './lib/usePullRefresh'
import { useStatsOpen } from './lib/useStatsOpen'
import { useToast } from './lib/useToast'
import { useWeatherLoad } from './lib/useWeatherLoad'
import { useWeatherMotion } from './lib/useWeatherMotion'
import { observedSceneCode } from './lib/weatherScene'
import AppFooter from './components/AppFooter'
import { LoadFailScreen, LoadingScreen } from './components/BootScreens'
import BriefBanner from './components/BriefBanner'
import ComparePlaces from './components/ComparePlaces'
import CoupangBanner from './components/CoupangBanner'
import DetailList from './components/DetailList'
import { SectionBoundary } from './components/ErrorBoundary'
import { AirCard, CommuteCompare, InAppBanner, SunRow } from './components/Extras'
import { CompareCard, TomorrowCard, WeekCard } from './components/ForecastCards'
import HeroCard from './components/HeroCard'
import HourlyCard from './components/HourlyCard'
import PlaceBar from './components/PlaceBar'
import PrepCard from './components/PrepCard'
import RoadCctv from './components/RoadCctv'
import Settings from './components/Settings'
import SettingsNudge from './components/SettingsNudge'
import Toast from './components/Toast'
import TopBar from './components/TopBar'
import WeatherFx from './components/WeatherFx'
import WhenVisible from './components/WhenVisible'
import './App.css'
import './journal.css'
import './atmosphere.css'
import './artwork.css'
import './charts.css'
// 지도·GIF 해석기는 첫 화면에 필요 없으므로 화면에 나올 때 불러온다
const RadarMap = lazy(() => import('./components/RadarMap'))
// 운영자용 — 주소 끝 #stats 로만 연다
const StatsPanel = lazy(() => import('./components/StatsPanel'))
const ShareSheet = lazy(() => import('./components/ShareSheet'))

export default function App() {
  const [toast, setToast] = useToast()
  const places = usePlaces(setToast)
  const { favorites, selectedId, setSelectedId, homeId, tempPlace, setTempPlace } = places
  const weather = useWeatherLoad({ selectedId, setSelectedId, favorites, tempPlace, setToast })
  const { status, failHint, loc, wx, kmaNow, air, online } = weather
  const { pushPlace, persona, setPersona, notifySignal, bumpNotify } = useNotifySetup(homeId, favorites, weather.currentFix)
  const { normal, warnItems } = usePlaceExtras(loc?.lat, loc?.lon)
  useRadarWarmup(loc?.lat, loc?.lon)
  const { motionEnabled, reducedMotion, motionPaused, toggleMotion } = useWeatherMotion()
  const [showTop, setShowTop] = useShowTop()
  const [statsOpen, closeStats] = useStatsOpen()
  const [visitors, setVisitors] = useState<VisitorCounts | null>(null)
  const [tipsOpen, setTipsOpen] = useState(true)
  const [sectionOrder, setSectionOrder] = useState<SectionKey[]>(loadOrder)
  const [blockOrder, setBlockOrder] = useState<BlockKey[]>(loadBlocks)
  /** 헤더의 지역 버튼을 누를 때마다 올려서 검색창을 연다 */
  const [searchSignal, setSearchSignal] = useState(0)
  const [settingsSignal, setSettingsSignal] = useState(0)
  const [orderSignal, setOrderSignal] = useState(0)
  const [feel, setFeel] = useState(loadFeel)
  const [commute, setCommute] = useState<CommutePrefs>(loadCommute)
  /** 기기 공유 창을 못 쓸 때 띄우는 시트 */
  const [sheet, setSheet] = useState<{ blob: Blob | null; text: string; shareUrl: string } | null>(null)
  const pullRefresh = usePullRefresh(() => {
    trackEvent('refresh', { via: 'pull' })
    weather.load(selectedId)
  }, status === 'loading' || statsOpen || sheet !== null)

  useEffect(() => {
    fetchVisitorCounts().then(setVisitors)
  }, [])

  /** 도시 페이지(/c/busan/)·공유 링크(?lat=...)로 들어온 뒤 다른 지역으로 바꾸면 주소창을 루트로 정리한다 */
  function cleanPlaceUrl() {
    const base = import.meta.env.BASE_URL
    if (location.pathname !== base || location.search) {
      history.replaceState(null, '', `${base}${location.hash}`)
    }
  }

  function selectPlace(id: string) {
    if (id !== selectedId) cleanPlaceUrl()
    if (id === 'current') weather.askLocationNext()
    if (id !== selectedId) trackEvent('place_select', { kind: id === 'current' ? 'current' : 'favorite' })
    if (id === selectedId) weather.load(id)
    else setSelectedId(id)
  }

  function viewPlace(p: Place) {
    if (p.id !== selectedId) cleanPlaceUrl()
    setTempPlace(p)
    if (p.id === selectedId) weather.load(p.id)
    else setSelectedId(p.id)
  }

  function onFeelVote(v: FeelVote) {
    setFeel(voteFeel(v))
    trackEvent('feel_vote', { v })
  }

  function onSetCommute(next: CommutePrefs) {
    setCommute(next)
    saveCommute(next)
    trackEvent('commute_set', { on: next.on, am: next.am, pm: next.pm })
  }

  function applyOrder(next: SectionKey[]) {
    setSectionOrder(next)
    saveOrder(next)
  }

  function applyBlocks(next: BlockKey[]) {
    setBlockOrder(next)
    saveBlocks(next)
  }

  // 배경 테마: 기상청 관측(PTY)이 강수를 잡으면 관측 기준으로
  const theme = wx ? themeClass(observedSceneCode(wx.nowCode, kmaNow?.pty), wx.nowIsDay) : 'bg-loading'
  // iOS·안드로이드 상태바 색을 현재 날씨 하늘 색과 맞춘다
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta) meta.content = themeMetaColor(theme)
  }, [theme])

  // 첫 로딩에만 뼈대 화면. 지역 전환 등 갱신 중에는 기존 화면을 유지한다.
  if (status === 'loading' && (!wx || !loc)) return <LoadingScreen theme={theme} />
  if (!wx || !loc) {
    return (
      <LoadFailScreen
        failHint={failHint}
        online={online}
        canUseCurrent={selectedId !== 'current'}
        onRetry={() => selectPlace(selectedId)}
        onUseCurrent={() => selectPlace('current')}
      />
    )
  }

  const view = buildAppView({
    wx,
    kmaNow,
    air,
    warnItems,
    placeLabel: loc.label,
    feelOffset: feel.offset,
    persona,
    nowMs: Date.now(),
    deviceOffsetSec: -new Date().getTimezoneOffset() * 60,
  })
  const showFallback = loc.isFallback && selectedId === 'current' && !detectInApp()

  async function onShare(from: 'hero' | 'bottom') {
    if (!wx || !loc) return
    trackEvent('share', { from })
    // 캔버스 그리기 코드는 누를 때만 받는다
    const { shareCompare } = await import('./lib/share')
    const r = await shareCompare(
      {
        place: loc.label.replace(' (기본 위치)', ''),
        lat: loc.lat,
        lon: loc.lon,
        nowTemp: wx.nowTemp,
        condition: view.now.label,
        delta: wx.nowTemp - wx.yesterdaySameHour,
        today: wx.today,
        yesterday: wx.yesterday,
        air: air ? GRADE_LABEL[air.grade] : null,
        // 받는 사람이 보는 그림 — 고른 말투(거친 말 포함)가 아니라 기본 말투로
        tip: buildGlance({ ...view.glanceArgs, persona: 'default' }).headline,
        utcOffsetSec: wx.utcOffsetSec,
      },
      // 기기 공유 창을 못 쓰는 환경(앱 안 브라우저 등) — 그림을 화면에 띄운다
      (blob, text, shareUrl) => setSheet({ blob, text, shareUrl }),
    )
    if (r === 'shared') trackEvent('share_done')
  }

  /** 섹션 하나 (값을 아직 못 받았거나 받을 수 없는 곳 — 해외 일부 — 은 그리지 않는다) */
  const renderSection = (key: SectionKey) => {
    switch (key) {
      case 'air':
        return air && <AirCard air={air} />
      case 'prep':
        return (
          (view.prepTips.length > 0 || view.picks.length > 0) && (
            <PrepCard
              view={view}
              tipsOpen={tipsOpen}
              onToggleTips={() => setTipsOpen((o) => !o)}
              feelAnswered={answeredToday(feel)}
              feelOffset={feel.offset}
              onFeelVote={onFeelVote}
            />
          )
        )
      case 'compare':
        return <CompareCard wx={wx} ahead={view.ahead} yestWindow={view.yestWindow} normal={normal} />
      case 'tomorrow':
        return <TomorrowCard wx={wx} alerts={view.alerts} />
      case 'week':
        return <WeekCard wx={wx} ahead={view.ahead} />
      case 'places':
        return <ComparePlaces baseLabel={loc.label} baseWx={wx} favorites={favorites} />
      case 'sun':
        return (
          <section className="card">
            <h2 className="section-title">해·자외선</h2>
            <SunRow sun={wx.sun} uv={wx.uvMaxToday} />
          </section>
        )
      default:
        return null
    }
  }

  /** 메인 화면 큰 블록 하나. 순서는 설정 > 화면 순서에서 바꾼다 (lib/blocks) */
  const renderBlock = (key: BlockKey) => {
    switch (key) {
      case 'cctv':
        return (
          <SectionBoundary name="cctv">
            <RoadCctv lat={loc.lat} lon={loc.lon} label={loc.label} />
          </SectionBoundary>
        )
      case 'hero':
        return (
          <SectionBoundary name="hero">
            <HeroCard
              view={view}
              wx={wx}
              kmaNow={kmaNow}
              hasAir={!!air}
              loading={status === 'loading'}
              motionEnabled={motionEnabled}
              reducedMotion={reducedMotion}
              motionPaused={motionPaused}
              onToggleMotion={toggleMotion}
              onShare={() => onShare('hero')}
              onRefresh={() => {
                trackEvent('refresh')
                selectPlace(selectedId)
              }}
              onJump={(target) => {
                trackEvent('summary_tap', { target })
                jumpTo(target, () => setShowTop(true))
              }}
            />
          </SectionBoundary>
        )
      case 'flow':
        return (
          <section className="journal-flow card" data-jump="hourly" aria-labelledby="flow-title">
            <header className="journal-heading">
              <h2 id="flow-title">오늘의 흐름</h2>
            </header>
            <SectionBoundary name="hourly">
              <HourlyCard wx={wx} embedded observed={view.observedRain} />
            </SectionBoundary>
            <CommuteCompare wx={wx} prefs={commute} />
          </section>
        )
      case 'outlook':
        return (
          <section className="journal-outlook card" aria-labelledby="outlook-title">
            <header className="journal-heading">
              <h2 id="outlook-title">내일과 이번 주</h2>
            </header>
            <div className="journal-outlook-grid">
              <SectionBoundary name="tomorrow">{renderSection('tomorrow')}</SectionBoundary>
              <SectionBoundary name="week">{renderSection('week')}</SectionBoundary>
            </div>
          </section>
        )
      case 'details':
        return <DetailList order={sectionOrder} lines={view.details} airGrade={air?.grade} trend={view.trend} render={renderSection} />
      case 'radar':
        return (
          <SectionBoundary name="radar">
            <section className="card radar-card" data-jump="radar">
              <h2 className="section-title radar-title">
                <Drop size={18} weight="duotone" className="rain-icon" aria-hidden /> 비구름 레이더
              </h2>
              <WhenVisible minHeight={320} margin={900}>
                <Suspense
                  fallback={
                    <div className="radar-map radar-loading" role="status">
                      지도 불러오는 중…
                    </div>
                  }
                >
                  <RadarMap lat={loc.lat} lon={loc.lon} tempC={wx.nowTemp} observedRaining={view.raining} />
                </Suspense>
              </WhenVisible>
            </section>
          </SectionBoundary>
        )
    }
  }

  return (
    <>
      {/* 상단 브리핑 띠: .shell(overflow: hidden) 바깥에 고정. 지역·날씨가 바뀌면 같이 바뀐다 */}
      {!statsOpen && (
        <SettingsNudge
          notifyPlace={pushPlace}
          persona={persona}
          onOpenSettings={() => setSettingsSignal((n) => n + 1)}
          onNotifyChange={bumpNotify}
        />
      )}
      <BriefBanner wx={wx} resetKey={`${selectedId}|${loc.label}`} airGrade={air?.grade ?? null} airTomorrowGrade={air?.tomorrowMorning?.grade ?? null} persona={persona} />
      {pullRefresh.pull > 12 && (
        <div className="pull-indicator" role="status" aria-live="polite">
          {pullRefresh.ready ? '놓으면 새로고침' : '당겨서 새로고침'}
        </div>
      )}
      <WeatherFx scene={view.scene} paused={motionPaused} />
      <div className={`shell journal-app has-brief ${theme} ${status === 'loading' ? 'refreshing' : ''}`}>
        <a className="skip-link" href="#weather-main">
          날씨 본문으로 건너뛰기
        </a>
        <TopBar visitors={visitors} status={status} onRetry={() => selectPlace(selectedId)} placeLabel={loc.label} onOpenSearch={() => setSearchSignal((n) => n + 1)}>
          <Settings
            loc={{ lat: loc.lat, lon: loc.lon, label: loc.label }}
            notifyPlace={pushPlace}
            favorites={favorites}
            homeId={homeId}
            onSetHome={places.setHome}
            sectionOrder={sectionOrder}
            onSetOrder={applyOrder}
            blockOrder={blockOrder}
            onSetBlocks={applyBlocks}
            orderSignal={orderSignal}
            persona={persona}
            onSetPersona={setPersona}
            openSignal={settingsSignal}
            notifySignal={notifySignal}
            commute={commute}
            onSetCommute={onSetCommute}
            feelOffset={feel.offset}
            onResetFeel={() => setFeel(resetFeel())}
            visitors={visitors}
            motionEnabled={motionEnabled}
            reducedMotion={reducedMotion}
            onToggleMotion={toggleMotion}
          />
        </TopBar>

        <InAppBanner />

        {!online && (
          <div className="offline-note" role="status">
            <WifiSlash size={18} weight="bold" aria-hidden />
            <span>
              인터넷에 연결되어 있지 않아요
              <small>마지막으로 받은 날씨({fmtClock(wx.fetchedAt)} 기준)를 보여드리고 있어요</small>
            </span>
          </div>
        )}

        {/* 랜드마크: 스크린리더가 "지역 선택 / 본문 / 바닥글"로 건너뛸 수 있게. 화면 배치는 그대로(display: contents) */}
        <div role="region" aria-label="지역 선택" className="loc-region">
          <PlaceBar
            favorites={favorites}
            selectedId={selectedId}
            onSelect={selectPlace}
            onView={viewPlace}
            onRemove={places.removeFavorite}
            onMove={places.moveFavorite}
            openSearchSignal={searchSignal}
            needLocation={showFallback}
            onReorder={places.reorderFavorites}
          />

          {/* 위치를 몰라 서울을 보고 있으면 따로 안내 카드를 쌓지 않고 「현재 위치」 칩이 「내 위치 켜기」로 바뀐다 (PlaceBar).
              앱 안 브라우저에서는 위치가 원래 안 된다 — 위쪽 안내 배너가 이유를 말한다 */}
          {tempPlace?.id === selectedId && !favorites.some((f) => f.id === selectedId) && (
            <button type="button" className="star-add" onClick={() => places.addFavorite(tempPlace)}>
              <Star size={16} weight="fill" aria-hidden /> {tempPlace.name} 즐겨찾기에 추가
            </button>
          )}
        </div>

        <main className="app-main">
          <div id="weather-main" tabIndex={-1} key={selectedId} className="switch-enter">
            {blockOrder.map((key) => (
              <Fragment key={key}>{renderBlock(key)}</Fragment>
            ))}
            {/* 공유는 첫 화면 구석의 작은 버튼만 있어서 거의 쓰이지 않았다 — 다 보고 난 자리에 한 번 더 */}
            <button type="button" className="share-bottom" onClick={() => onShare('bottom')}>
              <ShareNetwork size={18} weight="bold" aria-hidden /> 친구에게 오늘 날씨 보내기
            </button>
            <button type="button" className="share-bottom" onClick={() => setOrderSignal((n) => n + 1)}>
              <ArrowsDownUp size={18} weight="bold" aria-hidden /> 화면 순서 바꾸기
            </button>
            {/* 안드로이드 폰 웹에서만: 홈 화면 위젯이 되는 앱(APK) 받기 */}
            {showApkDownload() && (
              <a className="share-bottom apk-bottom" href={APK_URL} onClick={() => trackEvent('apk_download', { from: 'bottom' })}>
                <DownloadSimple size={18} weight="bold" aria-hidden /> 안드로이드 앱 받기 · 홈 화면 위젯
              </a>
            )}
            <CoupangBanner id={1020558} template="carousel" height={140} />
            <CoupangBanner id={1020557} template="banner" height={90} maxWidth={728} />
          </div>
        </main>

        <AppFooter />
        {toast && <Toast toast={toast} />}
        {showTop && (
          <button
            type="button"
            className="to-top"
            aria-label="맨 위로"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
              })
            }
          >
            <ArrowUp size={20} weight="bold" aria-hidden />
          </button>
        )}
        {sheet && (
          <Suspense fallback={null}>
            <ShareSheet blob={sheet.blob} text={sheet.text} shareUrl={sheet.shareUrl} onClose={() => setSheet(null)} />
          </Suspense>
        )}
        {statsOpen && (
          <Suspense fallback={null}>
            <StatsPanel onClose={closeStats} />
          </Suspense>
        )}
      </div>
    </>
  )
}
