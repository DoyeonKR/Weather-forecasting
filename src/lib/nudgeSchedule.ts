// 설정 안내 팝업을 언제 띄울지 — 순수 함수(테스트 가능).
// 예전에는 두 번째 방문부터 들어올 때마다 떴다 (14일간 94번 떠서 설정으로 간 건 13번).
// 이제: 두 번째 방문부터, 일주일에 한 번까지, 모두 세 번까지. 팝업에서 설정으로 가거나 알림을 켰으면 그만.

export const NUDGE_GAP_MS = 7 * 24 * 3600_000
export const NUDGE_MAX_SHOWS = 3

export interface NudgeLog {
  /** 이 기기에서 앱을 연 횟수 (세션 단위) */
  visits: number
  /** 팝업을 띄운 횟수 */
  shows: number
  /** 마지막으로 띄운 때 (ms) */
  lastShown: number | null
  /** 팝업에서 설정으로 갔거나 알림을 켰다 — 기능을 알았으니 더 띄우지 않는다 */
  acted: boolean
}

export const EMPTY_LOG: NudgeLog = { visits: 0, shows: 0, lastShown: null, acted: false }

/** 새 세션 하나: 띄울지와 저장할 기록 */
export function decideNudge(prev: NudgeLog, nowMs: number): { show: boolean; next: NudgeLog } {
  const visits = prev.visits + 1
  const base = { ...prev, visits }
  // 첫 방문에는 날씨를 바로 보게 한다
  if (visits < 2 || prev.acted || prev.shows >= NUDGE_MAX_SHOWS) return { show: false, next: base }
  if (prev.lastShown !== null && nowMs - prev.lastShown < NUDGE_GAP_MS && nowMs >= prev.lastShown) {
    return { show: false, next: base }
  }
  return { show: true, next: { ...base, shows: prev.shows + 1, lastShown: nowMs } }
}

/** 저장된 글자 → 기록. 예전 버전이 남긴 방문 수(visits 키)도 이어받는다 */
export function parseLog(raw: string | null, legacyVisits: string | null): NudgeLog {
  try {
    const o = raw ? JSON.parse(raw) : null
    if (o && typeof o === 'object') {
      return {
        visits: Number(o.visits) || 0,
        shows: Number(o.shows) || 0,
        lastShown: typeof o.lastShown === 'number' ? o.lastShown : null,
        acted: o.acted === true,
      }
    }
  } catch {
    // 깨진 기록은 처음부터
  }
  return { ...EMPTY_LOG, visits: Number(legacyVisits) || 0 }
}
