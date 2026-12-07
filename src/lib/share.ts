// "어제와 비교" 공유 카드 — 캔버스로 그림을 만들어 기기 공유 시트로 보낸다.
// 서버가 필요 없다. 파일 공유가 안 되는 브라우저는 링크 공유 → 링크 복사 → 그림 저장 순으로 내려간다.

import { buildShareUrl } from './sharePlace'

export interface ShareInput {
  place: string
  /** 공유 링크에 지역을 함께 담을 좌표 */
  lat?: number
  lon?: number
  nowTemp: number
  condition: string
  /** 지금 - 어제 같은 시각 */
  delta: number
  today: { tmin: number; tmax: number }
  yesterday: { tmin: number; tmax: number }
  air?: string | null
  /** 오늘 챙길 것 한 줄 (받는 사람이 보는 그림이라 늘 기본 말투) */
  tip?: string | null
  /** 해당 지역 UTC 오프셋(초) — 해외 지역 공유 카드 시각을 현지 시각으로 표시 */
  utcOffsetSec?: number
}

/** sheet: 기기 공유 창을 못 써서 화면 시트로 넘김(그림·복사 버튼) */
export type ShareResult = 'shared' | 'sheet' | 'cancelled'

export const SHARE_URL = buildShareUrl()
const FONT = "'Pretendard', 'Apple SD Gothic Neo', 'Malgun Gothic', system-ui, sans-serif"

/** 한 줄 요약 — 카드 제목과 공유 문구에 같이 쓴다 */
export function headline(delta: number): string {
  const d = Math.round(Math.abs(delta) * 10) / 10
  // 기준(지금 vs 어제 같은 시각)을 문구에 적는다 — 링크 미리보기 그림은 하루 비교라 둘이 헷갈리지 않게
  if (d < 0.5) return '지금은 어제 이맘때와 비슷해요'
  return delta > 0 ? `지금은 어제 이맘때보다 ${d}° 따뜻해요` : `지금은 어제 이맘때보다 ${d}° 추워요`
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** 카드 분위기 — 더 따뜻하면 노을색, 더 추우면 겨울 하늘색, 비슷하면 맑은 파랑 */
function palette(delta: number): { from: string; to: string; glow: string } {
  const d = Math.round(Math.abs(delta) * 10) / 10
  if (d < 0.5) return { from: '#2f6bd8', to: '#59b0ff', glow: 'rgba(255,255,255,0.28)' }
  return delta > 0
    ? { from: '#ff5f3a', to: '#ffb63f', glow: 'rgba(255,240,170,0.45)' }
    : { from: '#1a2a6c', to: '#3f86e6', glow: 'rgba(190,220,255,0.35)' }
}

/**
 * 카톡·인스타에 붙일 그림 (1080×1350, 피드 4:5).
 * 예전 카드는 흰 바탕에 회색 글씨라 대화방에서 눈에 띄지 않았다 → 숫자 하나를 크게, 색으로 따뜻함·추움을 바로 읽게.
 * 기준을 그림에 적는다("어제 이맘때보다") — 링크 미리보기의 하루 비교와 헷갈리지 않게.
 */
export async function drawShareCard(s: ShareInput): Promise<Blob | null> {
  const W = 1080
  const H = 1350
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')
  if (!ctx) return null
  try {
    await document.fonts?.ready
  } catch {
    // 글꼴을 못 기다려도 기본 글꼴로 그린다
  }
  const pal = palette(s.delta)
  const d = Math.round(Math.abs(s.delta) * 10) / 10
  const same = d < 0.5

  // 배경: 대각선 그라데이션 + 오른쪽 위 빛
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, pal.from)
  bg.addColorStop(1, pal.to)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W - 120, 140, 0, W - 120, 140, 520)
  glow.addColorStop(0, pal.glow)
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  const fitText = (text: string, x: number, y: number, max: number, weight: number, size: number, min: number) => {
    let sz = size
    ctx.font = `${weight} ${sz}px ${FONT}`
    while (sz > min && ctx.measureText(text).width > max) {
      sz -= 4
      ctx.font = `${weight} ${sz}px ${FONT}`
    }
    ctx.fillText(text, x, y)
    return ctx.measureText(text).width
  }

  // 위: 앱 이름 알약 + 지역·날짜
  ctx.fillStyle = 'rgba(255,255,255,0.2)'
  ctx.font = `800 34px ${FONT}`
  const brand = '무능한 날씨예측기'
  const bw = ctx.measureText(brand).width + 56
  roundRect(ctx, 80, 84, bw, 70, 35)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.fillText(brand, 108, 132)
  const date =
    typeof s.utcOffsetSec === 'number' && Number.isFinite(s.utcOffsetSec)
      ? new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(Date.now() + s.utcOffsetSec * 1000)
      : new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date())
  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  fitText(s.place, 80, 252, W - 160, 800, 60, 36)
  ctx.fillStyle = 'rgba(255,255,255,0.78)'
  ctx.font = `600 36px ${FONT}`
  ctx.fillText(date, 80, 310)

  // 가운데: 기준 + 큰 숫자 + 말
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.font = `700 50px ${FONT}`
  ctx.fillText(same ? '지금은 어제 이맘때와' : '지금은 어제 이맘때보다', 80, 450)
  ctx.fillStyle = '#ffffff'
  if (same) {
    fitText('비슷해요', 76, 640, W - 160, 900, 190, 100)
  } else {
    ctx.font = `900 250px ${FONT}`
    const num = `${d.toFixed(1)}°`
    ctx.fillText(num, 70, 680)
    const nw = ctx.measureText(num).width
    // 숫자 옆 화살표 (오르면 위, 내리면 아래)
    const ax = 70 + nw + 70
    const up = s.delta > 0
    const top = 480
    const bot = 660
    const tip = up ? top : bot
    ctx.beginPath()
    ctx.moveTo(ax, up ? bot : top)
    ctx.lineTo(ax, tip)
    ctx.moveTo(ax - 48, up ? tip + 52 : tip - 52)
    ctx.lineTo(ax, tip)
    ctx.lineTo(ax + 48, up ? tip + 52 : tip - 52)
    ctx.lineWidth = 22
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()
    fitText(up ? '따뜻해요' : '추워요', 80, 800, W - 160, 900, 120, 70)
  }

  // 아래 흰 카드: 지금 기온 + 오늘·어제 범위 + 챙길 것
  const cy = 880
  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  roundRect(ctx, 60, cy, W - 120, 390, 44)
  ctx.fill()
  ctx.fillStyle = '#1d2433'
  fitText(`지금 ${(Math.round(s.nowTemp * 10) / 10).toFixed(1)}° · ${s.condition}${s.air ? ` · 미세먼지 ${s.air}` : ''}`, 110, cy + 82, W - 220, 800, 46, 32)

  const lo = Math.floor(Math.min(s.today.tmin, s.yesterday.tmin)) - 1
  const hi = Math.ceil(Math.max(s.today.tmax, s.yesterday.tmax)) + 1
  const bx = 230
  const barW = W - bx - 290
  const xOf = (t: number) => bx + ((t - lo) / Math.max(1, hi - lo)) * barW
  const rows: [string, { tmin: number; tmax: number }, string][] = [
    ['오늘', s.today, pal.from],
    ['어제', s.yesterday, '#b8c0cc'],
  ]
  rows.forEach(([name, r, color], k) => {
    const y = cy + 170 + k * 84
    ctx.fillStyle = '#4a5363'
    ctx.font = `800 38px ${FONT}`
    ctx.fillText(name, 110, y + 13)
    ctx.fillStyle = '#eceff3'
    roundRect(ctx, bx, y - 17, barW, 34, 17)
    ctx.fill()
    ctx.fillStyle = color
    roundRect(ctx, xOf(r.tmin), y - 17, Math.max(xOf(r.tmax) - xOf(r.tmin), 34), 34, 17)
    ctx.fill()
    ctx.fillStyle = '#1d2433'
    ctx.font = `800 36px ${FONT}`
    ctx.fillText(`${Math.round(r.tmin)}° ~ ${Math.round(r.tmax)}°`, bx + barW + 26, y + 13)
  })
  if (s.tip) {
    ctx.fillStyle = '#1d2433'
    fitText(s.tip, 110, cy + 345, W - 220, 800, 40, 28)
  }

  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.font = `600 30px ${FONT}`
  ctx.fillText('어제와 비교해 주는 날씨 · doyeonkr.github.io/Weather-forecasting', 80, 1318)

  return await new Promise((resolve) => cv.toBlob((b) => resolve(b), 'image/png'))
}

export async function shareCompare(
  s: ShareInput,
  /** 기기 공유 창을 못 쓸 때 — 앱이 시트를 띄운다. 그림을 못 만들었어도 문구는 보낸다 */
  onSheet: (blob: Blob | null, text: string, shareUrl: string) => void,
): Promise<ShareResult> {
  const shareUrl =
    s.lat !== undefined && s.lon !== undefined
      ? buildShareUrl({ lat: s.lat, lon: s.lon, name: s.place }, new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10).replace(/-/g, ''))
      : SHARE_URL
  const text = `${s.place}, ${headline(s.delta)} (지금 ${Math.round(s.nowTemp)}°, ${s.condition})`
  const blob = await drawShareCard(s).catch(() => null)
  const file = blob ? new File([blob], 'eojeboda-today.png', { type: 'image/png' }) : null
  try {
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: `${text}\n${shareUrl}` })
      return 'shared'
    }
    if (navigator.share) {
      await navigator.share({ title: '무능한 날씨예측기', text, url: shareUrl })
      return 'shared'
    }
  } catch (e) {
    // 사용자가 공유 창을 닫은 것은 실패가 아니다
    if ((e as Error)?.name === 'AbortError') return 'cancelled'
  }
  // 예전에는 여기서 몰래 파일을 내려받았다. 앱 안 브라우저(WebView)는 그 다운로드를 막는 일이 많아서
  // "저장했어요"라고 알려 놓고 아무것도 저장되지 않았다 → 그림을 화면에 보여주고 사용자가 고르게 한다.
  onSheet(blob, text, shareUrl)
  return 'sheet'
}
