// 바닥글 — 문의, 패밀리 사이트, 주요 지역 페이지 링크, 개인정보·데이터 출처, 패치 노트
import { ChatCircleDots, EnvelopeSimple } from '../icons'
import cities from '../lib/cities.json'
import { PARTNERS_NOTICE, partnersActive } from '../lib/partners'

export default function AppFooter() {
  const base = import.meta.env.BASE_URL
  return (
    <footer className="foot">
      <a className="feedback-btn kakao" href="https://open.kakao.com/o/sMM1eS0f" target="_blank" rel="noreferrer">
        <ChatCircleDots size={18} aria-hidden /> 오픈채팅으로 문의하기
      </a>
      <p className="muted small">오픈채팅으로 보내주시면 개선 의견을 실시간으로 반영해드려요.</p>
      <a
        className="feedback-btn"
        href={`mailto:kdy7854@naver.com?subject=${encodeURIComponent('[무능한 날씨예측기] 개선 의견')}&body=${encodeURIComponent('앱을 쓰다가 이런 점이 아쉬웠어요:\n\n')}`}
      >
        <EnvelopeSimple size={18} aria-hidden /> 메일로 보내기
      </a>
      <p className="muted small">문의: kdy7854@naver.com</p>
      <p className="muted small">
        패밀리 사이트:{' '}
        <a className="family-link" href="https://doyeonkr.github.io/our-days/" target="_blank" rel="noreferrer">
          우리들의 하루 (커플 앱)
        </a>
      </p>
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
      {partnersActive() && <p className="muted small">{PARTNERS_NOTICE}</p>}
      <p className="muted small">
        위치는 날씨를 물어볼 때만 쓰고 기기 안에 둡니다. 알림을 켜면 알림 보낼 지역과 시간만
        저장하고, 알림을 끄면 지웁니다. 방문 수와 어떤 버튼이 쓰이는지는 이름 없이 숫자만 셉니다.
      </p>
      <p className="muted small">
        데이터: 기상청 · 에어코리아 · Open-Meteo · RainViewer · © OpenStreetMap · 미세먼지에 '예측 모델'이
        붙은 값은 CAMS 모델이라 측정소 값과 다를 수 있어요
      </p>
      <p className="muted small">
        <a className="family-link" href="https://blog.naver.com/kdy7854/224386138785" target="_blank" rel="noreferrer">
          v{__APP_VERSION__} 패치 노트
        </a>
      </p>
    </footer>
  )
}
