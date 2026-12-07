// 날씨를 아직 못 그릴 때의 화면 — 첫 로딩(뼈대)과 첫 로딩 실패
// 지역 전환 등 갱신 중에는 이 화면 대신 기존 화면을 유지한다
import { useEffect, useRef, useState } from 'react'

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
  /** 인터넷이 연결돼 있는지 (끊겼으면 다시 연결될 때 useWeatherLoad 가 알아서 다시 받는다) */
  online: boolean
  /** 다른 지역을 보다 실패했으면 「현재 위치로 보기」도 준다 */
  canUseCurrent: boolean
  onRetry: () => void
  onUseCurrent: () => void
}

/** 저절로 다시 받기까지 기다리는 초 — 실패할 때마다 길게, 세 번 뒤에는 손으로만 */
const AUTO_RETRY_S = [10, 30, 60]
// 실패 화면은 다시 받는 동안 사라졌다 다시 나타난다(뼈대 화면) → 횟수는 화면 밖에 둔다
let autoTries = 0

/** 날씨를 정상적으로 불러온 뒤 자동 재시도 횟수를 초기화한다 */
export function resetAutoRetry(): void {
  autoTries = 0
}

/**
 * 처음 열 때 날씨를 못 받은 화면. 예전에는 회색 바탕에 문장 하나와 「다시 시도」만 있어서
 * 무슨 앱인지, 기다리면 되는지 다시 눌러야 하는지 알 수 없었다.
 */
export function LoadFailScreen({ failHint, online, canUseCurrent, onRetry, onUseCurrent }: FailProps) {
  const wait = AUTO_RETRY_S[autoTries]
  const [left, setLeft] = useState(wait ?? 0)
  const auto = online && wait !== undefined
  useEffect(() => {
    if (!auto) return
    const t = window.setInterval(() => {
      // 화면을 안 보고 있으면 세지 않는다 (백그라운드 탭에서 헛요청을 쌓지 않게)
      if (document.visibilityState !== 'visible') return
      setLeft((n) => n - 1)
    }, 1000)
    return () => window.clearInterval(t)
  }, [auto])
  const fired = useRef(false)
  useEffect(() => {
    if (!auto || left > 0 || fired.current) return
    fired.current = true
    autoTries++
    onRetry()
  }, [auto, left, onRetry])

  return (
    <div className="shell center bg-loading fail-screen">
      <h1 className="brand">무능한 날씨예측기</h1>
      <div className="card fail-card" role="alert">
        <p className="fail-title">날씨를 불러오지 못했어요.</p>
        {failHint && <p className="muted small">{failHint}</p>}
        <p className="muted small" aria-live="off">
          {!online
            ? '인터넷이 다시 연결되면 저절로 다시 받아요.'
            : auto
              ? `${Math.max(0, left)}초 뒤 저절로 다시 받아요.`
              : '날씨 서버가 오래 답하지 않아요. 잠시 뒤 다시 눌러 주세요.'}
        </p>
        <div className="fail-actions">
          <button type="button" className="retry" onClick={onRetry}>
            지금 다시 시도
          </button>
          {canUseCurrent && (
            <button type="button" className="retry ghost" onClick={onUseCurrent}>
              현재 위치로 보기
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
