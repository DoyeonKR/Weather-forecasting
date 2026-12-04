// 첫 카드: 지금 기온·상태 그림, 한 줄 결론, 요약 8칸, 체감·습도·바람
import { ArrowClockwise, ArrowsLeftRight, CalendarBlank, Hoodie, Leaf, MapTrifold, Pause, Play, ShareNetwork, SunHorizon, TShirt, Umbrella } from '../icons'
import type { AppView } from '../lib/appView'
import { round1 } from '../lib/compare'
import type { KmaNow } from '../lib/kmaNow'
import type { SummaryTarget } from '../lib/summary'
import { fmtClock, fmtWind } from '../lib/units'
import type { WeatherData } from '../lib/weather'
import { iconTone, weatherIcon, type UiIcon } from '../lib/weatherIcon'
import { STALE_MS } from '../lib/useWeatherLoad'
import { WarnBanner } from './Extras'
import WeatherArtwork from './WeatherArtwork'
import WeatherBackdrop from './WeatherBackdrop'

interface Props {
  view: AppView
  wx: WeatherData
  kmaNow: KmaNow | null
  hasAir: boolean
  loading: boolean
  motionEnabled: boolean
  reducedMotion: boolean
  motionPaused: boolean
  onToggleMotion: () => void
  onShare: () => void
  onRefresh: () => void
  onJump: (target: SummaryTarget) => void
}

export default function HeroCard({ view, wx, kmaNow, hasAir, loading, motionEnabled, reducedMotion, motionPaused, onToggleMotion, onShare, onRefresh, onJump }: Props) {
  const { scene, glance, summary, tomorrowLabel, prepTomorrow, windNow, now } = view
  const summaryIcon: Record<SummaryTarget, UiIcon> = {
    hourly: Umbrella,
    prep: (prepTomorrow ? wx.tomorrow : wx.today).tmax < 17 ? Hoodie : TShirt,
    air: Leaf,
    compare: ArrowsLeftRight,
    tomorrow: weatherIcon(tomorrowLabel.label),
    week: CalendarBlank,
    sun: SunHorizon,
    radar: MapTrifold,
  }
  return (
    <section className={`hero card journal-overview hero-immersive scene-${scene.kind} sky-${scene.sky}`} aria-label="지금 날씨와 챙길 것">
      <WeatherBackdrop scene={scene} paused={motionPaused} />
      <WarnBanner hits={view.warnHits} />
      <div className="hero-date">
        <span>{new Intl.DateTimeFormat('ko-KR', { month: '2-digit', day: '2-digit', weekday: 'long' }).format(new Date())}</span>
        <span className="hero-actions">
          <button
            type="button"
            className="hero-updated weather-motion-toggle"
            aria-label={reducedMotion ? '기기 동작 줄이기 설정으로 배경 효과가 꺼져 있어요' : motionEnabled ? '날씨 배경 효과 멈추기' : '날씨 배경 효과 재생하기'}
            aria-pressed={!motionPaused}
            disabled={reducedMotion}
            onClick={onToggleMotion}
            title={reducedMotion ? '기기의 동작 줄이기 설정을 따릅니다' : motionPaused ? '날씨 배경 효과 켜기' : '날씨 배경 효과 끄기'}
          >
            {motionPaused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
            <span className="motion-label">배경 효과</span>
          </button>
          <button type="button" className="hero-updated" onClick={onShare} aria-label="어제와 비교한 오늘 날씨 공유하기">
            <ShareNetwork size={14} weight="bold" aria-hidden /> <span className="hero-share-label">공유</span>
          </button>
          <button
            type="button"
            className={`hero-updated ${Date.now() - wx.fetchedAt > STALE_MS ? 'stale' : ''}`}
            onClick={onRefresh}
            disabled={loading}
            aria-label={loading ? '날씨 새로 받는 중' : `${fmtClock(wx.fetchedAt)} 기준 날씨, 눌러서 새로고침`}
          >
            <ArrowClockwise size={14} weight="bold" aria-hidden className={loading ? 'spin' : ''} />
            {loading ? '갱신 중…' : `${fmtClock(wx.fetchedAt)} 기준`}
          </button>
        </span>
      </div>
      <div className="hero-story">
        <div className="hero-reading">
          <div className="hero-main">
            <div className="hero-info">
              <div className={`hero-temp ${round1(wx.nowTemp).toFixed(1).length > 4 ? 'hero-temp-wide' : ''}`}>
                {round1(wx.nowTemp).toFixed(1)}
                <span>°</span>
              </div>
              <div className="hero-condition">{now.label}</div>
            </div>
            <WeatherArtwork label={now.label} isDay={wx.nowIsDay} size={144} variant="illustrated" priority />
          </div>
        </div>
      </div>
      <div className="hero-decision">
        <h2 className="glance-head">{glance.headline}</h2>
        {glance.note && <p className="glance-note">{glance.note}</p>}
        {/* 요약 8칸: 아래 섹션을 한 칸씩 대표한다. 스크롤하지 않아도 다 보이고, 누르면 그 섹션으로 내려간다 */}
        <nav className="summary-grid" aria-label="날씨 요약, 누르면 해당 정보로 이동">
          {summary.map((t) => {
            const Icon = summaryIcon[t.target]
            return (
              <button
                key={t.target}
                type="button"
                className={`summary-tile tone-${t.tone} t-${t.target}${t.target === 'tomorrow' ? ` sky-${iconTone(tomorrowLabel.label)}` : ''}`}
                disabled={t.value === '-' || (t.target === 'air' && !hasAir)}
                aria-label={`${t.label} ${t.value}. ${t.section}으로 이동`}
                onClick={() => onJump(t.target)}
              >
                <span className="summary-icon">
                  <Icon size={20} weight="duotone" aria-hidden />
                </span>
                <b className="summary-value">{t.value}</b>
                <span className="summary-label">{t.label}</span>
              </button>
            )
          })}
        </nav>
        <div className="hero-subs">
          {reducedMotion && <p className="weather-motion-note">기기의 동작 줄이기 설정으로 배경 효과가 꺼져 있어요.</p>}
          <p className="hero-line">
            <span>
              체감 <b>{round1(wx.nowApparent).toFixed(1)}°</b>
            </span>
            <span>
              습도 <b>{Math.round(kmaNow?.reh ?? wx.nowHumidity)}%</b>
            </span>
            <span>
              {windNow != null ? '바람' : '오늘 최대 바람'} <b>{fmtWind(windNow ?? wx.today.windMax ?? 0)}</b>
              {scene.windLevel >= 2 && <em className="hero-wind-tag">{scene.windLevel === 3 ? '매우 강함' : '다소 강함'}</em>}
            </span>
          </p>
        </div>
      </div>
    </section>
  )
}
