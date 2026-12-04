// 지역별 검색 페이지(/c/<도시>/)와 링크 미리보기 그림을 만드는 순수 함수 — test/city-pages.test.mjs 가 확인한다.
// 사이트는 화면을 JS 로 그리는 한 장짜리라 검색 로봇이 읽을 글이 거의 없었다. 도시마다 제목·설명·본문 글을 가진
// HTML 을 따로 두고, 앱은 그 페이지에서도 똑같이 뜬다(본문 글은 앱이 그려지면 사라진다).
//
// 숫자는 "하루 예보끼리" 비교다(아침 최저·낮 최고). 앱 안 공유 문구는 "지금 vs 어제 이맘때"라서
// 그림과 글에 기준을 꼭 적는다 — 기준이 다른 두 "어제보다"가 나란히 보이면 하나가 틀렸다고 읽힌다.

export const SITE = 'https://doyeonkr.github.io/Weather-forecasting/'
export const BASE = '/Weather-forecasting/'

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const r0 = (n) => Math.round(n)

/** Open-Meteo 응답 하나 → { date, today, yesterday } (날짜는 응답의 현지 날짜를 그대로 쓴다 — CI 시계는 UTC) */
export function pickDays(res) {
  const d = res?.daily
  if (!d?.time || d.time.length < 2) return null
  const at = (i) => ({ tmin: d.temperature_2m_min[i], tmax: d.temperature_2m_max[i], code: d.weather_code?.[i] ?? null, prob: d.precipitation_probability_max?.[i] ?? null })
  const y = at(0)
  const t = at(1)
  if (![y.tmin, y.tmax, t.tmin, t.tmax].every(Number.isFinite)) return null
  return { date: d.time[1], today: t, yesterday: y }
}

/** 차이 말: "3° 낮아요" / "2° 높아요" / "비슷해요" (1° 미만은 비슷) */
export function diffWord(d) {
  const v = Math.round(Math.abs(d))
  if (v < 1) return '비슷해요'
  return `${v}° ${d > 0 ? '높아요' : '낮아요'}`
}

/** 큰 제목 한 줄 — 아침·낮 중 더 많이 바뀐 쪽을 말한다. 기준(아침/낮)을 꼭 넣는다 */
export function headline(days) {
  const dMin = days.today.tmin - days.yesterday.tmin
  const dMax = days.today.tmax - days.yesterday.tmax
  const big = Math.abs(dMin) >= Math.abs(dMax) ? { when: '아침', d: dMin } : { when: '낮', d: dMax }
  if (Math.round(Math.abs(big.d)) < 1) return { text: '오늘은 어제와 기온이 비슷해요', tone: 'same' }
  const hot = days.today.tmax >= 25
  const word = big.d > 0 ? (hot ? '더워요' : '따뜻해요') : hot ? '선선해요' : '추워요'
  return { text: `오늘 ${big.when}은 어제보다 ${Math.round(Math.abs(big.d))}° ${word}`, tone: big.d > 0 ? 'warm' : 'cold' }
}

/** '2026-12-04' → '12월 4일' */
export function dateKo(iso) {
  const [, m, d] = iso.split('-').map(Number)
  return `${m}월 ${d}일`
}

export function describe(city, days) {
  if (!days) return `${city.name} 날씨를 어제와 비교해서 알려줘요. 어제보다 몇 도 높은지, 미세먼지, 비구름 레이더, 비 시작 알림까지.`
  const { today: t, yesterday: y } = days
  return `${dateKo(days.date)} ${city.name} 아침 최저 ${r0(t.tmin)}°(어제보다 ${diffWord(t.tmin - y.tmin)}), 낮 최고 ${r0(t.tmax)}°(어제보다 ${diffWord(t.tmax - y.tmax)}). 어제와 비교해 주는 날씨, 무능한 날씨예측기.`
}

export function titleOf(city, days) {
  const h = days ? ` — ${headline(days).text}` : ''
  return `${city.name} 날씨 어제보다 몇 도?${h} | 무능한 날씨예측기`
}

const PALETTE = {
  warm: ['#ff5f3a', '#ffb63f'],
  cold: ['#1a2a6c', '#3f86e6'],
  same: ['#2f6bd8', '#59b0ff'],
}

/** 링크 미리보기 그림 (1200×630) — resvg 로 PNG 로 굽는다. 글꼴 이름은 굽는 쪽에서 넘긴다 */
export function ogSvg(city, days, font) {
  const h = days ? headline(days) : { text: '어제와 비교해서 알려주는 날씨', tone: 'same' }
  const [a, b] = PALETTE[h.tone]
  const chip = (x, label, v, d) => `
    <rect x="${x}" y="440" width="330" height="120" rx="28" fill="#ffffff" fill-opacity="0.95"/>
    <text x="${x + 32}" y="488" font-size="30" font-weight="700" fill="#4a5363">${label}</text>
    <text x="${x + 32}" y="540" font-size="44" font-weight="700" fill="#1d2433">${r0(v)}°</text>
    <text x="${x + 140}" y="538" font-size="30" font-weight="700" fill="${d > 0.5 ? '#c2410c' : d < -0.5 ? '#1d4ed8' : '#4a5363'}">${esc(diffWord(d).replace('높아요', '↑').replace('낮아요', '↓'))}</text>`
  const body = days
    ? `${chip(70, '오늘 아침 최저', days.today.tmin, days.today.tmin - days.yesterday.tmin)}${chip(430, '오늘 낮 최고', days.today.tmax, days.today.tmax - days.yesterday.tmax)}
    <text x="72" y="606" font-size="24" font-weight="400" fill="#ffffff" fill-opacity="0.9">${esc(dateKo(days.date))} 예보 · 화살표는 어제 하루 예보와 비교</text>`
    : `<text x="72" y="520" font-size="36" font-weight="700" fill="#ffffff">어제보다 몇 도? 미세먼지 · 비구름 레이더 · 비 알림</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="${esc(font)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <radialGradient id="glow" cx="0.9" cy="0.15" r="0.6"><stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="70" y="56" width="290" height="58" rx="29" fill="#ffffff" fill-opacity="0.2"/>
  <text x="96" y="96" font-size="30" font-weight="700" fill="#ffffff">무능한 날씨예측기</text>
  <text x="70" y="235" font-size="110" font-weight="700" fill="#ffffff">${esc(city.name)}</text>
  <text x="72" y="330" font-size="52" font-weight="700" fill="#ffffff">${esc(h.text)}</text>
  ${body}
</svg>`
}

/** dist/index.html → 이 도시용 HTML. 바꿀 곳을 못 찾으면 던진다(조용히 엉뚱한 미리보기를 내보내지 않게) */
export function cityHtml(baseHtml, city, days, others, ogVersion) {
  const url = `${SITE}c/${city.slug}/`
  const title = titleOf(city, days)
  const desc = describe(city, days)
  const img = ogVersion ? `${SITE}og/${city.slug}.png?v=${ogVersion}` : `${SITE}og-image.png`
  let html = baseHtml
  const swap = (re, to, what) => {
    if (!re.test(html)) throw new Error(`index.html 에서 ${what} 를 못 찾음`)
    html = html.replace(re, to)
  }
  swap(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`, 'title')
  swap(/<meta\s+name="description"\s+content="[^"]*"\s*\/>/, `<meta name="description" content="${esc(desc)}" />`, 'description')
  swap(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`, 'canonical')
  swap(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${esc(title.split(' | ')[0])}" />`, 'og:title')
  swap(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/, `<meta property="og:description" content="${esc(desc)}" />`, 'og:description')
  swap(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`, 'og:url')
  swap(/<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${img}" />`, 'og:image')
  swap(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${esc(title.split(' | ')[0])}" />`, 'twitter:title')
  swap(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/, `<meta name="twitter:description" content="${esc(desc)}" />`, 'twitter:description')
  swap(/<meta name="twitter:image" content="[^"]*" \/>/, `<meta name="twitter:image" content="${img}" />`, 'twitter:image')
  // 한 단계 아래 폴더라 상대 주소(manifest·아이콘)가 깨진다 → 사이트 기준 절대 주소로
  html = html.replace(/(href|src)="(?!https?:|\/|#|data:)([^"]+)"/g, `$1="${BASE}$2"`)
  // 앱이 이 도시를 열게 (lib/cityPlace.ts 가 읽는다)
  swap(/<\/title>/, `</title>\n    <meta name="eojeboda:place" content="${esc(JSON.stringify({ lat: city.lat, lon: city.lon, name: city.name }))}" />`, 'title 끝')
  const t = days?.today
  const y = days?.yesterday
  const facts = days
    ? `<p>${esc(dateKo(days.date))} ${esc(city.name)}: 아침 최저 ${r0(t.tmin)}°, 낮 최고 ${r0(t.tmax)}°. 어제(아침 ${r0(y.tmin)}°, 낮 ${r0(y.tmax)}°)보다 아침은 ${esc(diffWord(t.tmin - y.tmin))}, 낮은 ${esc(diffWord(t.tmax - y.tmax))}.</p>`
    : ''
  const links = others.map((o) => `<a href="${BASE}c/${o.slug}/">${esc(o.name)}</a>`).join(' · ')
  const seo = `<main style="font-family:system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 20px;color:#333;line-height:1.6">
      <h1>${esc(city.name)} 날씨, 어제보다 추울까 따뜻할까?</h1>
      ${facts}
      <p>무능한 날씨예측기는 오늘 날씨를 어제와 비교해서 알려줘요. 어제보다 몇 도 높은지, 옷차림, 미세먼지, 비구름 레이더, 비 시작 알림까지 한 화면에서 봐요.</p>
      <p><a href="${BASE}">내 위치 날씨 보기</a></p>
      <p>다른 지역: ${links}</p>
    </main>`
  swap(/<div id="root"><\/div>/, `<div id="root">${seo}</div>`, 'root')
  return html
}

export function sitemap(cities, lastmod) {
  const u = (loc, pr) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>${pr}</priority>\n  </url>`
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- 빌드할 때 scripts/build-city-pages.mjs 가 만든다. 네이버 서치어드바이저·구글 서치 콘솔에 이 주소를 제출한다:
     ${SITE}sitemap.xml -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[u(SITE, '1.0'), ...cities.map((c) => u(`${SITE}c/${c.slug}/`, '0.8'))].join('\n')}
</urlset>
`
}
