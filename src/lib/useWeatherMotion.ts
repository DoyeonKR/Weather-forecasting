// 날씨 배경 효과 켜기·끄기. 기기의 "동작 줄이기" 설정이 켜져 있으면 버튼과 상관없이 멈춘다
import { useEffect, useState } from 'react'
import { loadWeatherMotion, saveWeatherMotion } from './weatherScene'

export function useWeatherMotion() {
  const [motionEnabled, setMotionEnabled] = useState(loadWeatherMotion)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReducedMotion(media.matches)
    if (media.addEventListener) media.addEventListener('change', sync)
    else media.addListener(sync)
    return () => {
      if (media.removeEventListener) media.removeEventListener('change', sync)
      else media.removeListener(sync)
    }
  }, [])
  const toggleMotion = () => {
    setMotionEnabled((prev) => {
      const next = !prev
      saveWeatherMotion(next)
      return next
    })
  }
  return { motionEnabled, reducedMotion, motionPaused: !motionEnabled || reducedMotion, toggleMotion }
}
