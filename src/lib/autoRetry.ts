// 처음 열 때 날씨를 못 받으면 저절로 다시 받는 횟수 (실패 화면 components/BootScreens.tsx).
// 실패 화면은 다시 받는 동안 사라졌다 다시 나타난다(뼈대 화면) → 횟수는 화면 밖, 여기에 둔다.
// 컴포넌트 파일에 함께 두면 빠른 새로고침(Fast Refresh)이 깨져서 따로 뺐다.

/** 저절로 다시 받기까지 기다리는 초 — 실패할 때마다 길게, 세 번 뒤에는 손으로만 */
const AUTO_RETRY_S = [10, 30, 60]
let autoTries = 0

/** 이번 실패 화면에서 기다릴 초. 다 썼으면 undefined (손으로만 다시 시도) */
export function nextAutoRetryWait(): number | undefined {
  return AUTO_RETRY_S[autoTries]
}

/** 저절로 한 번 다시 받았다 */
export function countAutoRetry(): void {
  autoTries++
}

/** 날씨를 정상적으로 불러온 뒤 자동 재시도 횟수를 초기화한다 */
export function resetAutoRetry(): void {
  autoTries = 0
}
