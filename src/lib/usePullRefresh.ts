// 화면 맨 위에서 아래로 당겨 새로고침 (PWA·안드로이드 앱에는 주소창 새로고침 버튼이 없다)
import { useEffect, useRef, useState } from 'react'

const THRESHOLD = 72
const MAX_PULL = 104

export function usePullRefresh(onRefresh: () => void, disabled = false) {
  const [pull, setPull] = useState(0)
  const start = useRef<{ x: number; y: number } | null>(null)
  const pulled = useRef(0)

  useEffect(() => {
    if (disabled) {
      start.current = null
      pulled.current = 0
      return
    }
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || window.scrollY > 2) return
      const target = e.target as HTMLElement | null
      // 모달·지도·가로 스크롤 영역 안에서는 당겨서 새로고침을 방해하지 않는다
      if (target?.closest('.sheet, .modal, .leaflet-container, .hourly-scroll, .placebar')) return
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
      pulled.current = 0
    }
    const onTouchMove = (e: TouchEvent) => {
      const s = start.current
      if (!s || e.touches.length !== 1) return
      const dx = e.touches[0].clientX - s.x
      const dy = e.touches[0].clientY - s.y
      if (dy <= 0 || Math.abs(dx) > dy || window.scrollY > 2) {
        if (pulled.current > 0) {
          pulled.current = 0
          setPull(0)
        }
        start.current = null
        return
      }
      const next = Math.min(MAX_PULL, Math.round(dy * 0.55))
      if (next > 8) {
        pulled.current = next
        setPull(next)
      }
    }
    const onTouchEnd = () => {
      if (pulled.current >= THRESHOLD) onRefresh()
      start.current = null
      pulled.current = 0
      setPull(0)
    }
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchEnd, { passive: true })
    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [onRefresh, disabled])

  return { pull, ready: pull >= THRESHOLD }
}
