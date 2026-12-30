// 바닥글 — 앱 다운로드, 문의, 주요 지역 페이지 링크, 패밀리 사이트·패치 노트, 개인정보·데이터 출처 (한 가지에 한 줄)
import { ChatCircleDots, DownloadSimple, EnvelopeSimple } from '../icons'
import cities from '../lib/cities.json'
import { APK_URL, showApkLink } from '../lib/nativeWidget'
import { PARTNERS_NOTICE, partnersActive } from '../lib/partners'
import { trackEvent } from '../lib/track'

export default function AppFooter() {
  const base = import.meta.env.BASE_URL
  return (
    <footer className="foot">
      {showApkLink() && (
        <a className="feedback-btn foot-app" href={APK_URL} onClick={() => trackEvent('apk_download', { from: 'bottom' })}>
          <DownloadSimple size={18} weight="bold" aria-hidden /> 안드로이드 앱 다운로드
        </a>
      )}
      <div className="foot-row">
        <a className="feedback-btn kakao" href="https://open.kakao.com/o/sMM1eS0f" target="_blank" rel="noreferrer">
          <ChatCircleDots size={18} aria-hidden /> 오픈채팅 문의
        </a>
        <a
          className="feedback-btn"
          href={`mailto:kdy7854@naver.com?subject=${encodeURIComponent('[무능한 날씨예측기] 개선 의견')}&body=${encodeURIComponent('앱을 쓰다가 이런 점이 아쉬웠어요:\n\n')}`}
        >
          <EnvelopeSimple size={18} aria-hidden /> 메일 문의
        </a>
      </div>
      <details className="foot-cities">
        <summary className="muted small">주요 지역 오늘 날씨 ({cities.length}곳)</summary>
        <nav aria-label="주요 지역 오늘 날씨">
          {cities.map((c) => (
            <a key={c.slug} href={`${base}c/${c.slug}/`} className="foot-city-link">
              {c.name}
            </a>
          ))}
        </nav>
      </details>
      <p className="muted small foot-links">
        <a className="family-link" href="https://doyeonkr.github.io/our-days/" target="_blank" rel="noreferrer">
          커플 앱 「우리들의 하루」
        </a>
        <a className="family-link" href="https://blog.naver.com/kdy7854/224386138785" target="_blank" rel="noreferrer">
          v{__APP_VERSION__} 패치 노트
        </a>
      </p>
      {/* 아래 세 줄은 짧게 두되 빼지 않는다 — 제휴 고지, 개인정보 안내, 자료 출처 표시는 있어야 한다 */}
      <p className="muted small">위치는 기기에만 저장 · 알림을 켜면 지역과 시간만 서버에 저장 · 이용 통계는 익명</p>
      <p className="muted small">데이터: 기상청 · 에어코리아 · Open-Meteo(CAMS) · RainViewer · © OpenStreetMap</p>
      {partnersActive() && <p className="muted small">{PARTNERS_NOTICE}</p>}
    </footer>
  )
}
