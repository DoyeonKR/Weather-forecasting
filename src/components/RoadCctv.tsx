// 동네 CCTV — 보고 있는 동네에서 가장 가까운 도로 영상을 누르면 튼다.
// 데이터가 부족한 사람을 위해 누르기 전에는 영상도 재생기(hls.js)도 받지 않는다. 한 번에 30초까지만 튼다.
// 30km 안에 카메라가 없으면 칸을 통째로 숨긴다.
import { useEffect, useRef, useState } from 'react'
import { Play, VideoCamera } from '../icons'
import { CCTV_NEAR_KM, fetchDong, inCctvArea, loadCameras, type RoadCamera } from '../lib/cctv'

const PLAY_MS = 30_000
const DATA_NOTE = '30초 재생 · 데이터 보통 5MB'
/** 파주 영상은 10초씩 잘라 보내 빠른 인터넷에서도 7초쯤 걸린다 — 느린 폰에서 고장으로 오해하지 않게 넉넉히 */
const START_TIMEOUT_MS = 25_000
/** 드물게 첫 연결이 멈춘 채로 있다 (응봉고개, 2026-12-28). 이만큼 안 나오면 한 번 새로 연결한다 */
const RECONNECT_MS = 10_000
/** 교통정보센터가 가끔 잠깐 끊긴다 (서버도 이미 세 번 시도한 뒤다) */
const RETRY_MS = [500, 5_000, 20_000]
/** 위 칸이 늦게 채워지거나 살짝 스크롤해도 화면에서 잠깐 벗어난다. 그때마다 끊으면 7초짜리 시작을 처음부터 되풀이한다 */
const LEAVE_MS = 3_000

type Phase = 'idle' | 'loading' | 'playing' | 'stopped' | 'failed'

/** 영상 하나. 누를 때부터 받고, active 가 꺼지면(화면 밖·다른 카메라) 받기를 멈추고 처음 상태로 돌아간다 */
function Player({ cam, active }: { cam: RoadCamera; active: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  /** 틀 때마다 올린다 (0 = 아직 안 누름) — 실시간이라 멈춘 곳부터가 아니라 지금부터 새로 받는다 */
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (active) return
    setRound(0)
    setPhase('idle')
  }, [active])

  function start() {
    // 아이폰 저전력 모드는 누른 순간에 부른 재생만 허용한다. 영상 주소는 조금 뒤에 붙으므로 여기서 먼저 허락을 받아 둔다
    const video = videoRef.current
    if (video) {
      video.muted = true
      video.play().catch(() => {})
    }
    setPhase('loading')
    setRound((n) => n + 1)
  }

  useEffect(() => {
    const video = videoRef.current
    if (!video || round === 0) return
    let gone = false
    let hls: import('hls.js').default | null = null
    let stopTimer: number | undefined
    let reconnectTimer: number | undefined

    const fail = () => {
      if (gone) return
      window.clearTimeout(startTimer)
      window.clearTimeout(reconnectTimer)
      window.clearTimeout(stopTimer)
      hls?.destroy()
      hls = null
      setPhase('failed')
    }
    const startTimer = window.setTimeout(fail, START_TIMEOUT_MS)
    const onPlaying = () => {
      window.clearTimeout(startTimer)
      window.clearTimeout(reconnectTimer)
      setPhase('playing')
      stopTimer ??= window.setTimeout(() => {
        // 마지막 장면을 남기고 받기만 멈춘다
        video.pause()
        hls?.stopLoad()
        setPhase('stopped')
      }, PLAY_MS)
    }
    const play = () => {
      video.play().catch((e: unknown) => {
        // 그래도 재생이 막히면 영상 고장이 아니니 재생 버튼을 다시 보인다
        if (gone || (e as { name?: string })?.name !== 'NotAllowedError') return
        window.clearTimeout(startTimer)
        window.clearTimeout(reconnectTimer)
        setPhase('stopped')
      })
    }
    video.addEventListener('playing', onPlaying)

    // 사파리는 이 형식을 스스로 틀 수 있지만, 느린 카메라에서 9~13초 걸리고 도중에 끊겼다 (hls.js 는 3~4초, 2026-12-28 비교).
    // 그래서 hls.js 를 먼저 쓰고, 못 쓰는 폰(iOS 17.1 이전)이거나 실패하면 자체 재생으로 넘어간다
    let native = false
    const playNative = () => {
      if (gone || native) return
      window.clearTimeout(reconnectTimer)
      hls?.destroy()
      hls = null
      if (video.canPlayType('application/vnd.apple.mpegurl') === '') return fail()
      native = true
      video.addEventListener('error', fail)
      video.src = cam.url
      play()
    }
    import('hls.js/light')
      .then(({ default: Hls }) => {
        if (gone) return
        if (!Hls.isSupported()) return playNative()
        const connect = () => {
          hls?.destroy()
          hls = new Hls({ maxBufferLength: 10, maxMaxBufferLength: 15, backBufferLength: 0 })
          hls.on(Hls.Events.ERROR, (_e, data) => {
            if (data.fatal) playNative()
          })
          hls.on(Hls.Events.MANIFEST_PARSED, play)
          hls.loadSource(cam.url)
          hls.attachMedia(video)
        }
        connect()
        reconnectTimer = window.setTimeout(connect, RECONNECT_MS)
      })
      .catch(playNative)

    return () => {
      gone = true
      window.clearTimeout(startTimer)
      window.clearTimeout(reconnectTimer)
      window.clearTimeout(stopTimer)
      video.removeEventListener('playing', onPlaying)
      video.removeEventListener('error', fail)
      hls?.destroy()
      if (native) {
        video.removeAttribute('src')
        video.load()
      }
    }
  }, [cam.url, round])

  return (
    <>
      <video ref={videoRef} hidden={phase === 'idle' || phase === 'failed'} muted playsInline disablePictureInPicture disableRemotePlayback aria-label={`${cam.name} 실시간 도로 영상`} />
      {(phase === 'idle' || phase === 'failed') && (
        <button type="button" className="cctv-start" onClick={start} aria-label={`${cam.name} 영상 ${phase === 'failed' ? '다시 시도' : '보기'}`}>
          <i>
            <Play size={26} weight="fill" aria-hidden />
          </i>
          <b>{phase === 'failed' ? '지금은 영상이 안 나와요' : '눌러서 실시간 영상 보기'}</b>
          <small>{phase === 'failed' ? '눌러서 다시 시도' : DATA_NOTE}</small>
        </button>
      )}
      {phase === 'loading' && <span className="cctv-wait">영상 불러오는 중…</span>}
      {phase === 'playing' && <span className="cctv-live">실시간</span>}
      {phase === 'stopped' && (
        <button type="button" className="cctv-again" onClick={start}>
          <Play size={18} weight="fill" aria-hidden /> 이어서 보기
        </button>
      )}
    </>
  )
}

export default function RoadCctv({ lat, lon, label }: { lat: number; lon: number; label: string }) {
  const [cameras, setCameras] = useState<RoadCamera[]>([])
  const [dong, setDong] = useState<string | null>(null)
  /** 맨 위 칸이라 늦게 끼어들면 날씨 카드가 밀린다 → 찾는 동안에도 같은 크기의 빈 칸을 둔다 */
  const [searching, setSearching] = useState(() => inCctvArea(lat, lon))
  const [index, setIndex] = useState(0)
  const [onScreen, setOnScreen] = useState(false)
  const trackRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ctl = new AbortController()
    let retry: number | undefined
    setCameras([])
    setSearching(inCctvArea(lat, lon))
    setDong(null)
    setIndex(0)
    const load = async (tries: number) => {
      const r = await loadCameras(lat, lon, ctl.signal, tries)
      if (ctl.signal.aborted) return
      setCameras(r.cameras)
      setSearching(false)
      if (r.failed && r.cameras.length === 0 && tries < RETRY_MS.length) retry = window.setTimeout(() => load(tries + 1), RETRY_MS[tries])
      if (r.cameras.length > 0) {
        const name = await fetchDong(lat, lon, ctl.signal)
        if (!ctl.signal.aborted) setDong(name)
      }
    }
    load(0)
    return () => {
      ctl.abort()
      window.clearTimeout(retry)
    }
  }, [lat, lon])

  const has = cameras.length > 0
  useEffect(() => {
    const el = trackRef.current
    if (!has || !el) return
    let inView = false
    let leave: number | undefined
    const update = () => {
      window.clearTimeout(leave)
      if (document.visibilityState !== 'visible') setOnScreen(false)
      else if (inView) setOnScreen(true)
      else leave = window.setTimeout(() => setOnScreen(false), LEAVE_MS)
    }
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting
      update()
    })
    io.observe(el)
    document.addEventListener('visibilitychange', update)
    return () => {
      io.disconnect()
      window.clearTimeout(leave)
      document.removeEventListener('visibilitychange', update)
    }
  }, [has])

  if (!has && searching) {
    return (
      <section className="card cctv-card" aria-label="동네 CCTV">
        <h2 className="section-title cctv-title">
          <VideoCamera size={18} weight="duotone" aria-hidden /> 동네 CCTV
        </h2>
        <div className="cctv-track">
          <div className="cctv-slide">
            <span className="cctv-wait">가까운 카메라 찾는 중…</span>
          </div>
        </div>
        <div className="cctv-foot" />
      </section>
    )
  }
  if (!has) return null
  const at = Math.min(index, cameras.length - 1)
  const cam = cameras[at]
  const place = dong ?? label.replace(' (기본 위치)', '')

  function show(i: number) {
    const track = trackRef.current
    track?.scrollTo({ left: i * track.clientWidth, behavior: 'auto' })
    setIndex(i)
  }

  return (
    <section className="card cctv-card" aria-labelledby="cctv-title">
      <h2 className="section-title cctv-title" id="cctv-title">
        <VideoCamera size={18} weight="duotone" aria-hidden /> {cameras[0].km <= CCTV_NEAR_KM ? `지금 ${place} 근처` : `${place}에서 가장 가까운 CCTV`}
      </h2>
      <div
        className="cctv-track"
        ref={trackRef}
        onScroll={(e) => {
          const t = e.currentTarget
          const i = Math.round(t.scrollLeft / t.clientWidth)
          if (i !== at && i >= 0 && i < cameras.length) setIndex(i)
        }}
      >
        {cameras.map((c, i) => (
          <div className="cctv-slide" key={c.url}>
            <Player cam={c} active={i === at && onScreen} />
          </div>
        ))}
      </div>
      <div className="cctv-foot">
        <p>
          <b>{cam.name}</b> · {cam.km.toFixed(1)}km
          <small>영상 제공 {cam.source}</small>
        </p>
        {cameras.length > 1 && (
          <div className="cctv-dots" role="group" aria-label="다른 카메라">
            {cameras.map((c, i) => (
              <button key={c.url} type="button" aria-label={`${c.name} 보기`} aria-pressed={i === at} onClick={() => show(i)} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
