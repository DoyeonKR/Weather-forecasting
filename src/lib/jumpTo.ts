// 요약 칸 → 해당 섹션으로 내려간다. 접힌 디테일이면 펼친다
import type { SummaryTarget } from './summary'

/** onArrive: 내려간 뒤에 부른다 (맨 위로 버튼을 띄워 요약으로 돌아갈 길을 준다) */
export function jumpTo(target: SummaryTarget, onArrive: () => void): void {
  const el = document.querySelector<HTMLElement>(`[data-jump="${target}"]`)
  if (!el) return
  if (el instanceof HTMLDetailsElement) el.open = true
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // 내려가면 브리핑 띠가 낮아진다(44px). 그 바로 아래에 멈추도록 직접 계산한다.
  // 띠는 내려 읽는 동안 위로 숨었다가 올라갈 때 다시 나온다 → 지금 보이는 위치가 아니라 제자리(offsetTop)로 잰다
  const barTop = document.querySelector<HTMLElement>('.brief')?.offsetTop ?? 0
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - (barTop + 44 + 12), behavior: reduced ? 'auto' : 'smooth' })
  el.tabIndex = -1
  el.focus({ preventScroll: true })
  el.classList.remove('jump-flash')
  void el.offsetWidth
  el.classList.add('jump-flash')
  // 내려가는 동안은 스크롤 처리가 맨 위로 버튼을 숨긴다 → 도착한 뒤에 띄운다
  window.setTimeout(onArrive, reduced ? 0 : 1000)
}
