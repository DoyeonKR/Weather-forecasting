// 고른 지역의 날씨 받기 — 위치 찾기, 날씨·기상청 관측·미세먼지 받기, 캐시 먼저 보여주기,
// 오래 뒤에 다시 보거나 인터넷이 다시 연결되면 새로 받기
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { fetchAir, type AirNow } from './air'
import { locate, type Located } from './geo'
import { FetchFail } from './http'
import { detectInApp } from './inapp'
import { fetchKmaNow, inKoreaBounds, type KmaNow } from './kmaNow'
import { loadLast, saveLast } from './lastWeather'
import { syncWidgetPlace } from './nativeWidget'
import type { NotifyPlace } from './notifyPlace'
import type { Place } from './places'
import { trackEvent } from './track'
import type { ToastMsg } from './useToast'
import { resetAutoRetry } from '../components/BootScreens'
import { fetchWeather, type WeatherData } from './weather'

export type LoadStatus = 'loading' | 'ready' | 'error'

/** 탭으로 돌아왔을 때 이보다 오래된 날씨면 새로 받는다 */
export const STALE_MS = 15 * 60 * 1000

interface Opts {
  selectedId: string
  setSelectedId: Dispatch<SetStateAction<string>>
  favorites: Place[]
  tempPlace: Place | null
  setToast: Dispatch<SetStateAction<ToastMsg | null>>
}

export function useWeatherLoad({ selectedId, setSelectedId, favorites, tempPlace, setToast }: Opts) {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [failHint, setFailHint] = useState<string | null>(null)
  // 지난번에 받아 둔 날씨가 있으면 스피너 없이 그것부터 보여주고 곧바로 새로 받는다
  const [boot] = useState(() => loadLast(selectedId))
  const [loc, setLoc] = useState<Located | null>(boot?.loc ?? null)
  /** 마지막으로 받은 실제 현재 위치 (권한이 없어 받은 "서울 기본 위치"는 넣지 않는다) — 알림 기준 지역에 쓴다 */
  const [currentFix, setCurrentFix] = useState<NotifyPlace | null>(() => {
    const c = loadLast('current')?.loc
    return c && !c.isFallback ? { lat: c.lat, lon: c.lon, label: c.label } : null
  })
  const [wx, setWx] = useState<WeatherData | null>(boot?.wx ?? null)
  const [kmaNow, setKmaNow] = useState<KmaNow | null>(boot?.kmaNow ?? null)
  const [air, setAir] = useState<AirNow | null>(boot?.air ?? null)

  // 위치 권한 팝업은 사용자가 "현재 위치"를 직접 눌렀을 때만
  const promptRef = useRef(false)
  // 지역을 빠르게 바꿀 때 먼저 시작한 요청이 나중 결과를 덮어쓰지 않도록
  const loadSeq = useRef(0)
  // 지금 화면에 그려진 날씨가 어느 지역 것인지 (실패했을 때 선택을 되돌리는 기준)
  const loadedId = useRef(boot ? selectedId : '')

  const load = useCallback(
    async (id: string) => {
      const seq = ++loadSeq.current
      setStatus('loading')
      // 다른 지역으로 바꿀 때 받아 둔 날씨가 있으면 먼저 보여준다.
      // 지역 이름과 날씨가 같은 출처라 헤더와 본문이 어긋나지 않는다.
      if (loadedId.current !== id) {
        const cached = loadLast(id)
        if (cached) {
          setLoc(cached.loc)
          setWx(cached.wx)
          setKmaNow(cached.kmaNow)
          setAir(cached.air ?? null)
          loadedId.current = id
        } else {
          // 다른 지역의 미세먼지가 남아 있으면 안 된다
          setAir(null)
        }
      }
      try {
        let where: Located
        const fav = favorites.find((p) => p.id === id) ?? (tempPlace?.id === id ? tempPlace : undefined)
        if (fav) {
          where = { lat: fav.lat, lon: fav.lon, label: fav.name, isFallback: false }
        } else {
          const wantPrompt = promptRef.current
          promptRef.current = false
          where = await locate(wantPrompt)
          // GPS 를 기다리는 동안 사용자가 다른 지역을 골랐으면 이 결과는 버린다
          if (seq !== loadSeq.current) return
          if (!where.isFallback) setCurrentFix({ lat: where.lat, lon: where.lon, label: where.label })
          // 사용자가 "현재 위치"를 눌렀는데 못 가져왔다면 아무 일도 없는 것처럼 보이면 안 된다
          if (where.isFallback && wantPrompt) {
            setToast({
              text: detectInApp()
                ? '앱 안 브라우저에서는 위치가 막혀 있어요. 기본 브라우저에서 열어주세요'
                : '내 위치를 가져오지 못했어요. 브라우저의 위치 권한을 확인해주세요',
            })
          }
          // 권한이 없고 사용자가 요청한 것도 아니면, 즐겨찾기가 있을 때 그쪽을 우선
          if (where.isFallback && !wantPrompt && favorites.length > 0) {
            setSelectedId(favorites[0].id)
            return
          }
          // 위치를 몰라 서울을 보여주는 방문이 얼마나 되는지 (위치 안내를 더 할지 판단용)
          if (where.isFallback) trackEvent('loc_fallback', { asked: wantPrompt })
        }
        if (seq !== loadSeq.current) return
        const [weather, obs] = await Promise.all([
          fetchWeather(where.lat, where.lon, (n) => {
            if (n.firstFail) trackEvent('weather_fail', { reason: n.firstFail, status: n.status ?? 0, recovered: true, via: n.via })
          }),
          inKoreaBounds(where.lat, where.lon) ? fetchKmaNow(where.lat, where.lon) : Promise.resolve(null),
        ])
        if (seq !== loadSeq.current) return
        const isTemp = tempPlace?.id === id && !favorites.some((p) => p.id === id)
        // 지역 이름과 날씨는 같이 바뀌어야 한다. 먼저 바꾸면 갱신이 실패했을 때
        // 헤더는 부산, 기온은 서울 값인 화면이 그대로 남는다.
        setLoc(where)
        setWx(weather)
        setKmaNow(obs)
        // 잠깐 검색·공유 링크로 둘러보는 임시 지역은 홈 화면 위젯 동네를 덮어쓰지 않는다
        if (!isTemp) syncWidgetPlace(where)
        loadedId.current = id
        setFailHint(null)
        resetAutoRetry()
        setStatus('ready')
        saveLast(id, { loc: where, wx: weather, kmaNow: obs, air: null })
        // 미세먼지는 날씨를 붙잡지 않도록 따로 받는다 (없으면 줄만 안 보인다)
        fetchAir(where.lat, where.lon).then((a) => {
          if (seq !== loadSeq.current) return
          setAir(a)
          saveLast(id, { loc: where, wx: weather, kmaNow: obs, air: a })
        })
      } catch (e) {
        if (seq !== loadSeq.current) return
        const reason = e instanceof FetchFail ? e.reason : 'other'
        trackEvent('weather_fail', e instanceof FetchFail ? { reason: e.reason, status: e.status ?? 0, recovered: false } : { reason: 'other', recovered: false })
        setFailHint(
          navigator.onLine === false
            ? '인터넷 연결을 확인한 뒤 다시 시도해 주세요.'
            : reason === 'timeout'
              ? '날씨 서버 응답이 늦어지고 있어요. 잠시 뒤 다시 눌러주세요.'
              : '잠시 연결이 불안정해요. 잠시 뒤 다시 시도해 주세요.',
        )
        setStatus('error')
        // 화면에 이전 지역 날씨가 남아 있으면 선택 칩도 그 지역으로 되돌린다.
        // 칩은 부산인데 기온은 서울이면 사용자는 그것을 부산 날씨로 읽는다.
        if (loadedId.current && loadedId.current !== id) setSelectedId(loadedId.current)
      }
    },
    [favorites, tempPlace, setSelectedId, setToast],
  )

  useEffect(() => {
    load(selectedId)
    // favorites 변경만으로는 재로드하지 않음 (선택 변경 시에만)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  // 홈 화면 앱은 며칠씩 떠 있다. 다시 볼 때 오래된 날씨면 알아서 새로 받는다.
  const latest = useRef({ load, selectedId, fetchedAt: wx?.fetchedAt ?? 0, status })
  latest.current = { load, selectedId, fetchedAt: wx?.fetchedAt ?? 0, status }
  // 인터넷이 끊겼을 때: 안내를 띄우고, 다시 연결되면 알아서 새로 받는다
  const [online, setOnline] = useState(() => navigator.onLine !== false)
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      const { load: run, selectedId: id, fetchedAt } = latest.current
      if (fetchedAt && Date.now() - fetchedAt > STALE_MS) run(id)
    }
    const onOnline = () => {
      setOnline(true)
      const { load: run, selectedId: id, fetchedAt, status: st } = latest.current
      // 끊긴 사이 갱신에 실패했거나 2분 넘게 지났으면 바로 새로 받는다
      if (st === 'error' || !fetchedAt || Date.now() - fetchedAt > 2 * 60 * 1000) run(id)
    }
    const onOffline = () => setOnline(false)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  return {
    status,
    failHint,
    loc,
    wx,
    kmaNow,
    air,
    currentFix,
    online,
    load,
    /** 다음 "현재 위치" 받기에서는 위치 권한을 물어본다 (사용자가 직접 눌렀을 때) */
    askLocationNext: () => {
      promptRef.current = true
    },
  }
}
