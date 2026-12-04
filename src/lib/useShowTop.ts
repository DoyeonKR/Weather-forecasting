// 긴 화면에서 맨 위로 돌아가는 버튼을 띄울지.
// 내려가며 읽는 동안 계속 떠 있으면 주간 최고기온·레이더 "지금" 버튼·푸터 글씨를 가렸다 →
// 위로 올리기 시작할 때만(= 위로 가고 싶을 때) 나타나고, 다시 내려가면 숨는다.
import { useEffect, useState } from 'react'

export function useShowTop() {
  const [showTop, setShowTop] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      const dy = y - last
      if (Math.abs(dy) < 8) return // 손가락 떨림은 무시
      setShowTop(y > 900 && dy < 0)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return [showTop, setShowTop] as const
}
