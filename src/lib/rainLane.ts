// 시간대별 카드의 "비" 줄 — 칸마다 예상 강수량, 그래프 아래에 강수 안내.
// 가까운 48시간은 1시간 간격, 그 이후(모레~7일)는 3시간 간격으로 칸을 나누고 각 칸이 덮는 시간만큼 강수량을 더한다.

/** 가까운 fineHours 시간은 1시간 간격, 이후는 coarseStep 시간 간격으로 칸 인덱스와 칸 폭(시간)을 만든다 */
export function hourlyColumns(
  temp: (number | null | undefined)[],
  start: number,
  fineHours = 48,
  coarseStep = 3,
): { idx: number[]; spans: number[] } {
  const idx: number[] = []
  const spans: number[] = []
  for (let i = start; i < temp.length; ) {
    const step = i - start < fineHours ? 1 : coarseStep
    if (typeof temp[i] === 'number' && typeof temp[i - 24] === 'number') {
      idx.push(i)
      spans.push(step)
    }
    i += step
  }
  return { idx, spans }
}

/** 칸별 강수량(mm): idx[k] 시각부터 해당 칸이 덮는 시간(step 또는 spans[k]) 동안의 합 */
export function columnPrecip(precip: (number | null | undefined)[], idx: number[], step: number | number[]): number[] {
  return idx.map((i, k) => {
    const span = Array.isArray(step) ? (step[k] ?? 1) : step
    let sum = 0
    for (let j = i; j < i + span && j < precip.length; j++) {
      const v = precip[j]
      if (typeof v === 'number' && v > 0) sum += v
    }
    return Math.round(sum * 10) / 10
  })
}

/** 이 양부터 "비"로 친다 (0.1mm 미만은 표시도 0.0mm 라 잡음) */
export const RAIN_MIN_MM = 0.1

/** 다음 비 묶음: 처음 비가 오는 칸과, 거기서부터 비가 이어지는 동안의 합. 없으면 null */
export function nextRain(pr: number[]): { k: number; total: number } | null {
  const k = pr.findIndex((p) => p >= RAIN_MIN_MM)
  if (k < 0) return null
  let total = 0
  for (let j = k; j < pr.length && pr[j] >= RAIN_MIN_MM; j++) total += pr[j]
  return { k, total: Math.round(total * 10) / 10 }
}

/** 강수량 표기 — 1mm 미만은 소수 한 자리 */
export function mm(v: number): string {
  return v < 1 ? `${v.toFixed(1)}mm` : `${Math.round(v)}mm`
}

/**
 * 그래프 아래 강수 안내 — 무엇을 말할지 (우선순위 순).
 *  1. now    : 기상청 실황이 지금 비라고 한다 → "지금 비" (예보 양이 0이어도 — 모델이 소나기를 놓친다, 2026-11-27 제보)
 *              예보 막대가 함께 뜰 때도 있으므로 SVG 막대 줄과 겹치지 않게 그래프 아래 별도 줄로 그린다.
 *  2. chance : 앞쪽 칸 강수확률이 50%↑ 인데 예보 양은 0.1mm 미만 → "비 올 수 있어요 · 최대 61%"
 *              (예전에는 이때 며칠 뒤 "다음 비"만 보여 지금은 비가 안 오는 것처럼 읽혔다)
 *  3. next   : 비가 멀리 있으면 "다음 비 → 언제·얼마나"
 *  없으면 null. 가까운 칸에 실제 강수량이 있으면(막대가 보이면) 안내하지 않는다.
 */
export type LaneNote =
  | { kind: 'now'; mm: number | null }
  | { kind: 'chance'; prob: number }
  | { kind: 'next'; k: number; total: number }

export const CHANCE_PROB = 50

export function laneNote(
  pr: number[],
  prob: (number | null)[],
  observed: { raining: boolean; rn1: number | null } | null,
  firstN: number,
  nextMinCols: number,
): LaneNote | null {
  if (observed?.raining) return { kind: 'now', mm: observed.rn1 !== null && observed.rn1 > 0 ? observed.rn1 : null }
  const next = nextRain(pr)
  if (next && next.k < nextMinCols) return null // 곧 오는 비는 막대·숫자가 직접 보인다
  let best = -1
  for (let k = 0; k < Math.min(firstN, pr.length); k++) {
    const p = prob[k]
    if (pr[k] < RAIN_MIN_MM && typeof p === 'number' && p >= CHANCE_PROB) best = Math.max(best, p)
  }
  if (best >= 0) return { kind: 'chance', prob: best }
  return next ? { kind: 'next', k: next.k, total: next.total } : null
}
