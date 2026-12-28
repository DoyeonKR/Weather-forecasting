// 동네 CCTV — 보고 있는 동네에서 가장 가까운 도로 영상을 누르지 않아도 바로 튼다.
// 화면에 보일 때만 받고, 한 번에 30초까지만 튼다 (계속 틀면 데이터를 1분에 8~22MB 쓴다).
// 30km 안에 카메라가 없거나 영상이 안 나오면 칸을 통째로 숨긴다.
import { useEffect, useRef, useState } from 'react'
import { Play, VideoCamera } from '../icons'
import { CCTV_NEAR_KM, fetchDong, loadCameras, type RoadCamera } from '../lib/cctv'

const PLAY_MS = 30_000
/** 파주 영상은 10초씩 잘라 보내 빠른 인터넷에서도 7초쯤 걸린다 — 느린 폰에서 고장으로 오해하지 않게 넉넉히 */
const START_TIMEOUT_MS = 25_000
/** 교통정보센터가 가끔 잠깐 끊긴다 (서버도 이미 세 번 시도한 뒤다) */
const RETRY_MS = [500, 5_000, 20_000]
/** 위 칸이 늦게 채워지거나 살짝 스크롤해도 화면에서 잠깐 벗어난다. 그때마다 끊으면 7초짜리 시작을 처음부터 되풀이한다 */
const LEAVE_MS = 3_000

type Phase = 'loading' | 'playing' | 'stopped'

/** 영상 하나. 화면에 있는 동안만 만들어지고, 사라지면 받기를 멈춘다 */
function Player({ cam, onFail }: { cam: RoadCamera; onFail: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [phase, setPhase] = useState<Phase>('loading')
  /** 다시 틀 때마다 올린다 — 실시간이라 멈춘 곳부터가 아니라 지금부터 새로 받는다 */
  const [round, setRound] = useState(0)
  const failRef = useRef(onFail)
  useEffect(() => {
    failRef.current = onFail
  })

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    let gone = false
    let hls: import('hls.js').default | null = null
    let stopTimer: number | undefined

    const fail = () => {
      if (!gone) failRef.current()
    }
    const startTimer = window.setTimeout(fail, START_TIMEOUT_MS)
    const onPlaying = () => {
      window.clearTimeout(startTimer)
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
        // 아이폰 저전력 모드 등은 자동 재생을 막는다 → 영상 고장이 아니니 숨기지 않고 재생 버튼을 보인다
        if (gone || (e as { name?: string })?.name !== 'NotAllowedError') return
        window.clearTimeout(startTimer)
        setPhase('stopped')
      })
    }
    video.addEventListener('playing', onPlaying)
    // React 의 muted 는 속성으로 남지 않는 경우가 있어, 소리 없음을 직접 정해야 자동 재생이 허용된다
    video.muted = true

    // 사파리는 이 영상 형식을 스스로 튼다. 나머지는 재생기를 그때 받아 온다
    const native = video.canPlayType('application/vnd.apple.mpegurl') !== '' && !/Chrome|Chromium|Android/.test(navigator.userAgent)
    if (native) {
      video.addEventListener('error', fail)
      video.src = cam.url
      play()
    } else {
      import('hls.js/light')
        .then(({ default: Hls }) => {
          if (gone) return
          if (!Hls.isSupported()) return fail()
          hls = new Hls({ maxBufferLength: 10, maxMaxBufferLength: 15, backBufferLength: 0 })
          hls.on(Hls.Events.ERROR, (_e, data) => {
            if (data.fatal) fail()
          })
          hls.on(Hls.Events.MANIFEST_PARSED, play)
          hls.loadSource(cam.url)
          hls.attachMedia(video)
        })
        .catch(fail)
    }

    return () => {
      gone = true
      window.clearTimeout(startTimer)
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
      <video ref={videoRef} muted playsInline autoPlay disablePictureInPicture aria-label={`${cam.name} 실시간 도로 영상`} />
      {phase === 'loading' && <span className="cctv-wait">영상 불러오는 중…</span>}
      {phase === 'playing' && <span className="cctv-live">실시간</span>}
      {phase === 'stopped' && (
        <button
          type="button"
          className="cctv-again"
          onClick={() => {
            setPhase('loading')
            setRound((n) => n + 1)
          }}
        >
          <Play size={18} weight="fill" aria-hidden /> 이어서 보기
        </button>
      )}
    </>
  )
}

export default function RoadCctv({ lat, lon, label }: { lat: number; lon: number; label: string }) {
  const [cameras, setCameras] = useState<RoadCamera[]>([])
  const [dong, setDong] = useState<string | null>(null)
  const [index, setIndex] = useState(0)
  const [onScreen, setOnScreen] = useState(false)
  const boxRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ctl = new AbortController()
    let retry: number | undefined
    setCameras([])
    setDong(null)
    setIndex(0)
    const load = async (tries: number) => {
      const r = await loadCameras(lat, lon, ctl.signal, tries)
      if (ctl.signal.aborted) return
      setCameras(r.cameras)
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
    const el = boxRef.current
    if (!has || !el) return
    let inView = false
    let leave: number | undefined
    const update = () => {
      window.clearTimeout(leave)
      if (document.visibilityState !== 'visible') setOnScreen(false)
      else if (inView) setOnScreen(true)
      else leave = window.setTimeout(() => setOnScreen(false), LEAVE_MS)
    }
    const io = new IntersectionObserver(
      ([e]) => {
        inView = e.isIntersecting
        update()
      },
      { threshold: 0.4 },
    )
    io.observe(el)
    document.addEventListener('visibilitychange', update)
    return () => {
      io.disconnect()
      window.clearTimeout(leave)
      document.removeEventListener('visibilitychange', update)
    }
  }, [has])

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
    <section className="card cctv-card" ref={boxRef} aria-labelledby="cctv-title">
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
            {i === at && onScreen && <Player cam={c} onFail={() => setCameras((list) => list.filter((x) => x.url !== c.url))} />}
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
