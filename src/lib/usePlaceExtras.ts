// 지역이 바뀔 때만 받는 것들 — 평년(최근 10년)·기상특보, 레이더 미리 받기
import { useEffect, useState } from 'react'
import { inKoreaBounds } from './kmaNow'
import { warmLatestFrame } from './kmaRadar'
import { fetchNormal, type Normal } from './normals'
import { fetchWarnings, type WarnItem } from './warn'

/** 평년과 기상특보. 둘 다 실패하면 조용히 숨는다(null) */
export function usePlaceExtras(lat: number | undefined, lon: number | undefined) {
  const [normal, setNormal] = useState<Normal | null>(null)
  const [warnItems, setWarnItems] = useState<WarnItem[] | null>(null)
  useEffect(() => {
    if (lat === undefined || lon === undefined) return
    let alive = true
    setNormal(null)
    fetchNormal(lat, lon).then((n) => alive && setNormal(n))
    if (inKoreaBounds(lat, lon)) fetchWarnings().then((w) => alive && setWarnItems(w))
    else setWarnItems(null)
    return () => {
      alive = false
    }
  }, [lat, lon])
  return { normal, warnItems }
}

/** 페이지가 자리 잡은 뒤 지도 코드와 최신 레이더 이미지를 미리 받아 둔다 (데이터 절약 모드는 제외) */
export function useRadarWarmup(lat: number | undefined, lon: number | undefined) {
  useEffect(() => {
    if (lat === undefined || lon === undefined) return
    const conn = (navigator as { connection?: { saveData?: boolean } }).connection
    if (conn?.saveData) return
    const t = window.setTimeout(() => {
      void import('../components/RadarMap')
      warmLatestFrame(lat, lon)
    }, 1500)
    return () => window.clearTimeout(t)
  }, [lat, lon])
}
