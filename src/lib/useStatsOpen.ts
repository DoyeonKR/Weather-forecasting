// 운영자용 통계 창 — 주소 끝 #stats 로만 연다
import { useEffect, useState } from 'react'

export function useStatsOpen() {
  const [open, setOpen] = useState(() => location.hash === '#stats')
  useEffect(() => {
    const onHash = () => setOpen(location.hash === '#stats')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const close = () => {
    history.replaceState(null, '', location.pathname + location.search)
    setOpen(false)
  }
  return [open, close] as const
}
