// 날씨를 아직 못 그릴 때의 화면 — 첫 로딩(뼈대)과 첫 로딩 실패
// 지역 전환 등 갱신 중에는 이 화면 대신 기존 화면을 유지한다

export function LoadingScreen({ theme }: { theme: string }) {
  return (
    <div className={`shell ${theme}`}>
      <div className="skel-wrap" role="status" aria-label="위치와 날씨를 확인하고 있어요">
        <div className="skel-bar" />
        <div className="card skel-hero">
          <div className="skel-line sm" />
          <div className="skel-temp" />
          <div className="skel-line lg" />
          <div className="skel-grid">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="skel-tile" />
            ))}
          </div>
        </div>
        <p className="muted skel-caption">위치와 날씨를 확인하고 있어요…</p>
      </div>
    </div>
  )
}

interface FailProps {
  failHint: string | null
  /** 다른 지역을 보다 실패했으면 「현재 위치로 보기」도 준다 */
  canUseCurrent: boolean
  onRetry: () => void
  onUseCurrent: () => void
}

export function LoadFailScreen({ failHint, canUseCurrent, onRetry, onUseCurrent }: FailProps) {
  return (
    <div className="shell center bg-loading">
      <p>날씨를 불러오지 못했어요.</p>
      {failHint && <p className="muted small">{failHint}</p>}
      <button type="button" className="retry" onClick={onRetry}>
        다시 시도
      </button>
      {canUseCurrent && (
        <button type="button" className="retry ghost" onClick={onUseCurrent}>
          현재 위치로 보기
        </button>
      )}
    </div>
  )
}
