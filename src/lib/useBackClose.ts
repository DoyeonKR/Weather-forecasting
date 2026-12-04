// 창이 열려 있는 동안 안드로이드 뒤로가기로 닫히게 한다 (lib/backStack)
import { useEffect, useRef } from 'react'
import { pushBack } from './backStack'

export function useBackClose(open: boolean, close: () => void): void {
  // 닫기 함수가 매번 새로 만들어져도 등록 순서(누가 맨 위인지)는 그대로 두려고 ref 로 부른다
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })
  useEffect(() => {
    if (!open) return
    return pushBack(() => closeRef.current())
  }, [open])
}
