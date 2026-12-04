// 안드로이드 뒤로가기 → 맨 위에 열린 창(설정·검색·공유·레이더 크게 보기 등)부터 닫는다.
// 앱(MainActivity)이 뒤로가기를 받으면 window.eojebodaBack() 을 부르고,
// true 면 웹이 창을 닫은 것, false 면 열린 창이 없으니 앱이 원래대로 뒤로 간다(앱 닫기).
// 예전에는 창이 열려 있어도 뒤로가기가 곧장 앱을 닫았다.

interface Entry {
  close: () => void
}

const stack: Entry[] = []

/** 창이 열릴 때 등록한다. 돌려받은 함수를 창이 닫힐 때 부른다. */
export function pushBack(close: () => void): () => void {
  const entry: Entry = { close }
  stack.push(entry)
  return () => {
    const i = stack.lastIndexOf(entry)
    if (i >= 0) stack.splice(i, 1)
  }
}

/**
 * 뒤로가기 한 번. 열린 창이 있으면 가장 나중에 연 것을 닫고 true.
 * 닫기가 막혀 있어도(예: 저장 중) 뒤로가기는 여기서 소비한다 — 앱이 꺼지면 진행 중인 일이 버려진다.
 */
export function handleBack(): boolean {
  const top = stack[stack.length - 1]
  if (!top) return false
  top.close()
  return true
}

/** 열린 창 수 (테스트용) */
export function backDepth(): number {
  return stack.length
}

declare global {
  interface Window {
    eojebodaBack?: () => boolean
  }
}

/** 앱 안에서 뒤로가기를 받을 수 있게 전역에 건다 (브라우저에서는 불리지 않을 뿐 해가 없다) */
export function installBackBridge(): void {
  if (typeof window !== 'undefined') window.eojebodaBack = handleBack
}
