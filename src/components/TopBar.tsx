// 맨 위 줄 — 앱 이름, 방문자 수(Today·Total)·갱신 상태, 지역 바꾸기 버튼, 설정(children)
import type { ReactNode } from 'react'
import { CaretDown, Eye, MapPin } from '../icons'
import type { VisitorCounts } from '../lib/track'
import type { LoadStatus } from '../lib/useWeatherLoad'

interface Props {
  visitors: VisitorCounts | null
  status: LoadStatus
  onRetry: () => void
  placeLabel: string
  onOpenSearch: () => void
  children: ReactNode
}

export default function TopBar({ visitors, status, onRetry, placeLabel, onOpenSearch, children }: Props) {
  return (
    <header className="top">
      <div>
        <h1 className="brand">무능한 날씨예측기</h1>
        {/* 감싸는 요소를 고정으로 둬야 안쪽이 버튼과 문구로 교체돼도 읽어준다 */}
        <span className="top-meta">
          {visitors !== null && (
            <span className="visitors">
              <Eye size={13} aria-hidden />
              <span>Today <b>{visitors.today.toLocaleString('ko-KR')}</b></span>
              <span>Total <b>{visitors.total.toLocaleString('ko-KR')}</b></span>
            </span>
          )}
          <span aria-live="polite">
            {status === 'loading' ? (
              <span className="update-status">갱신 중…</span>
            ) : status === 'error' ? (
              <button type="button" className="visitors err" aria-label="날씨 갱신 실패, 눌러서 다시 시도" onClick={onRetry}>
                갱신 실패 · 다시 시도
              </button>
            ) : null}
          </span>
        </span>
      </div>
      <div className="top-right">
        {/* 위치 칩은 "다른 지역 보기" 하나만 한다. 새로고침은 날씨 카드의 기준 시각 버튼. */}
        <button type="button" className="loc" onClick={onOpenSearch} aria-label={`지역 바꾸기, 지금 ${placeLabel}`}>
          <MapPin size={17} weight="fill" aria-hidden />
          <span className="loc-name">{placeLabel.replace(' (기본 위치)', '(기본)')}</span>
          <CaretDown size={13} weight="bold" aria-hidden />
        </button>
        {children}
      </div>
    </header>
  )
}
