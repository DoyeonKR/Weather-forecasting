// vite build 뒤에 돈다: dist/c/<도시>/index.html, dist/og/<도시>.png, dist/sitemap.xml
// 날씨를 못 받거나 한글 글꼴이 없으면 숫자·그림 없이 페이지만 만든다 (배포를 막지 않는다).
// 글꼴이 없을 때 그림을 구우면 글자가 네모로 나온 미리보기가 퍼진다 → 그때는 그림을 아예 안 만들고 기본 og-image.png 를 쓴다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cityHtml, ogSvg, pickDays, sitemap } from './city-pages.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const cities = JSON.parse(fs.readFileSync(path.join(root, 'src/lib/cities.json'), 'utf8'))

// CI(우분투, fonts-noto-cjk) / 맥 — 둘 다 굵은 글꼴이 있는 파일
const FONTS = [
  { files: ['/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'], family: 'Noto Sans CJK KR' },
  { files: ['/System/Library/Fonts/AppleSDGothicNeo.ttc'], family: 'Apple SD Gothic Neo' },
]

const METEO_HOSTS = ['https://api.open-meteo.com/v1/forecast', 'https://historical-forecast-api.open-meteo.com/v1/forecast']

async function fetchDays() {
  let lastErr = null
  for (const host of METEO_HOSTS) {
    try {
      const url = new URL(host)
      url.searchParams.set('latitude', cities.map((c) => c.lat).join(','))
      url.searchParams.set('longitude', cities.map((c) => c.lon).join(','))
      url.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max')
      url.searchParams.set('timezone', 'Asia/Seoul')
      url.searchParams.set('past_days', '1')
      url.searchParams.set('forecast_days', '2')
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000) })
      if (!res.ok) throw new Error(`${host} ${res.status}`)
      const json = await res.json()
      const list = Array.isArray(json) ? json : [json]
      return cities.map((_, i) => pickDays(list[i]))
    } catch (e) {
      lastErr = e
      console.warn(`[city-pages] ${host} 실패, 다음 서버 시도: ${e.message}`)
    }
  }
  throw lastErr ?? new Error('open-meteo failed')
}

async function main() {
  const base = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
  let days = cities.map(() => null)
  try {
    days = await fetchDays()
  } catch (e) {
    console.warn(`[city-pages] 날씨를 못 받아 숫자 없이 만든다: ${e.message}`)
  }
  const font = FONTS.find((f) => f.files.every((p) => fs.existsSync(p)))
  let Resvg = null
  if (font) {
    try {
      ;({ Resvg } = await import('@resvg/resvg-js'))
    } catch (e) {
      console.warn(`[city-pages] resvg 를 못 불러 미리보기 그림 없이: ${e.message}`)
    }
  } else {
    console.warn('[city-pages] 한글 글꼴이 없어 미리보기 그림 없이 (기본 og-image.png 사용)')
  }
  const date = days.find(Boolean)?.date ?? new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
  const ver = date.replace(/-/g, '')
  fs.mkdirSync(path.join(dist, 'og'), { recursive: true })
  let images = 0
  cities.forEach((c, i) => {
    let ogVersion = null
    if (Resvg && days[i]) {
      const png = new Resvg(ogSvg(c, days[i], font.family), {
        font: { fontFiles: font.files, loadSystemFonts: false, defaultFontFamily: font.family },
      }).render().asPng()
      fs.writeFileSync(path.join(dist, 'og', `${c.slug}.png`), png)
      ogVersion = ver
      images++
    }
    const dir = path.join(dist, 'c', c.slug)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, 'index.html'), cityHtml(base, c, days[i], cities.filter((o) => o !== c), ogVersion))
  })
  fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap(cities, date))
  console.log(`[city-pages] ${cities.length}개 지역 페이지, 미리보기 그림 ${images}개, 숫자 있는 지역 ${days.filter(Boolean).length}개 (${date})`)
}

main().catch((e) => {
  console.error('[city-pages] 실패:', e)
  process.exit(1)
})
