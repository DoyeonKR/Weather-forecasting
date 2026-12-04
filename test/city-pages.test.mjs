// 지역별 검색 페이지(/c/<도시>/)·링크 미리보기 — 페이지 HTML 만들기와 앱 쪽 연결
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { cityHtml, headline, describe as describeCity, ogSvg, pickDays, sitemap } from '../scripts/city-pages.mjs'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const esbuild = require(path.join(root, 'node_modules', 'esbuild'))
const loadTs = (rel) => {
  const built = esbuild.buildSync({ entryPoints: [path.join(root, rel)], bundle: true, format: 'cjs', platform: 'node', write: false, define: { 'import.meta.env.PROD': 'false' } })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
  return mod.exports
}
const cities = JSON.parse(fs.readFileSync(path.join(root, 'src/lib/cities.json'), 'utf8'))
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
const seoul = cities.find((c) => c.slug === 'seoul')
const days = { date: '2026-12-04', today: { tmin: 0, tmax: 10 }, yesterday: { tmin: 3, tmax: 11 } }

test('도시 목록: slug 는 겹치지 않고 주소에 쓸 수 있는 글자만', () => {
  assert.equal(new Set(cities.map((c) => c.slug)).size, cities.length)
  for (const c of cities) assert.match(c.slug, /^[a-z-]+$/)
})

test('Open-Meteo 응답의 날짜 배열로 어제·오늘을 고른다 (빌드 서버 시계는 UTC 라 쓰지 않는다)', () => {
  const d = pickDays({ daily: { time: ['2026-12-03', '2026-12-04', '2026-12-05'], temperature_2m_min: [3, 0, 1], temperature_2m_max: [11, 10, 12] } })
  assert.equal(d.date, '2026-12-04')
  assert.deepEqual([d.yesterday.tmin, d.today.tmax], [3, 10])
  assert.equal(pickDays({ daily: { time: ['x'] } }), null)
})

test('큰 제목은 아침·낮 중 더 많이 바뀐 쪽을, 기준을 밝혀 말한다', () => {
  assert.equal(headline(days).text, '오늘 아침은 어제보다 3° 추워요')
  assert.equal(headline({ ...days, today: { tmin: 3.2, tmax: 11.4 } }).text, '오늘은 어제와 기온이 비슷해요')
  assert.equal(headline({ ...days, today: { tmin: 22, tmax: 31 }, yesterday: { tmin: 22, tmax: 28 } }).text, '오늘 낮은 어제보다 3° 더워요')
  assert.match(describeCity(seoul, days), /아침 최저 0°\(어제보다 3° 낮아요\), 낮 최고 10°\(어제보다 1° 낮아요\)/)
})

test('도시 페이지: 제목·설명·미리보기·주소가 그 도시로 바뀌고, 상대 주소는 절대 주소로', () => {
  const html = cityHtml(indexHtml, seoul, days, cities.filter((c) => c !== seoul), '20261204')
  assert.match(html, /<title>서울 날씨 어제보다 몇 도\? — 오늘 아침은 어제보다 3° 추워요 \| 무능한 날씨예측기<\/title>/)
  assert.match(html, /<link rel="canonical" href="https:\/\/doyeonkr\.github\.io\/Weather-forecasting\/c\/seoul\/" \/>/)
  assert.match(html, /og:image" content="https:\/\/doyeonkr\.github\.io\/Weather-forecasting\/og\/seoul\.png\?v=20261204"/)
  assert.match(html, /href="\/Weather-forecasting\/manifest\.webmanifest"/)
  assert.doesNotMatch(html, /href="(?!https?:|\/|#)/)
  assert.match(html, /<meta name="eojeboda:place" content="\{&quot;lat&quot;:37\.5665/)
  assert.match(html, /<div id="root"><main[\s\S]*서울 날씨, 어제보다 추울까 따뜻할까\?[\s\S]*<\/main><\/div>/)
  // 다른 도시로 가는 링크 (검색 로봇이 따라간다)
  assert.match(html, /href="\/Weather-forecasting\/c\/busan\/">부산</)
})

test('숫자가 없으면 기본 미리보기 그림을 쓴다', () => {
  const html = cityHtml(indexHtml, seoul, null, [], null)
  assert.match(html, /og:image" content="https:\/\/doyeonkr\.github\.io\/Weather-forecasting\/og-image\.png"/)
  assert.doesNotMatch(html, /아침 최저/)
})

test('index.html 모양이 바뀌어 바꿀 곳을 못 찾으면 조용히 넘어가지 않고 멈춘다', () => {
  assert.throws(() => cityHtml('<html><head></head><body></body></html>', seoul, days, [], null), /title/)
})

test('미리보기 그림에 기준(어제 하루 예보와 비교)이 적힌다', () => {
  const svg = ogSvg(seoul, days, 'X')
  assert.match(svg, /어제 하루 예보와 비교/)
  assert.match(svg, /오늘 아침 최저/)
})

test('사이트맵에 첫 화면과 모든 도시가 들어간다', () => {
  const xml = sitemap(cities, '2026-12-04')
  assert.equal((xml.match(/<loc>/g) ?? []).length, cities.length + 1)
  assert.match(xml, /<loc>https:\/\/doyeonkr\.github\.io\/Weather-forecasting\/c\/jeju\/<\/loc>/)
})

const { buildShareUrl, cityOf, cityFromPage } = loadTs('src/lib/sharePlace.ts')

test('공유: 도시 이름으로 시작하고 20km 안이면 그 도시 페이지로, 아니면 첫 화면으로', () => {
  assert.equal(cityOf({ lat: 35.163, lon: 129.163, name: '부산 해운대구' })?.slug, 'busan')
  assert.equal(cityOf({ lat: 37.5665, lon: 126.978, name: '서울 (기본 위치)' })?.slug, 'seoul')
  // 이름이 다르면 가까워도 아니다 (이웃 도시 숫자를 붙이지 않는다)
  assert.equal(cityOf({ lat: 37.39, lon: 126.95, name: '안양시 동안구' }), null)
  // 이름이 같아도 멀면 아니다
  assert.equal(cityOf({ lat: 35.5, lon: 129.4, name: '부산 어딘가' }), null)
  const u = new URL(buildShareUrl({ lat: 35.163, lon: 129.163, name: '부산 해운대구' }, '20261204'))
  assert.equal(u.pathname, '/Weather-forecasting/c/busan/')
  assert.equal(u.searchParams.get('d'), '20261204')
  // 공유 방문 집계(ref=share)가 도시 페이지 링크에서도 그대로여야 효과를 잰다
  assert.equal(u.searchParams.get('ref'), 'share')
  assert.equal(u.searchParams.get('place'), '부산 해운대구')
  const other = new URL(buildShareUrl({ lat: 37.39, lon: 126.95, name: '안양시 동안구' }, '20261204'))
  assert.equal(other.pathname, '/Weather-forecasting/')
  assert.equal(other.searchParams.get('d'), null)
})

test('도시 페이지의 meta 에서 열 지역을 읽는다', () => {
  const doc = (content) => ({ querySelector: () => (content === null ? null : { getAttribute: () => content }) })
  assert.deepEqual(cityFromPage(doc('{"lat":37.5665,"lon":126.978,"name":"서울"}')), { id: 'shared:37.5665,126.9780', name: '서울', lat: 37.5665, lon: 126.978 })
  assert.equal(cityFromPage(doc(null)), null)
  assert.equal(cityFromPage(doc('깨진 값')), null)
})

test('방문 기록 path: 도시 페이지는 루트 주소 + ?ref=city, 공유 링크가 먼저', () => {
  const { visitPath } = loadTs('src/lib/track.ts')
  assert.equal(visitPath('/Weather-forecasting/', ''), '/Weather-forecasting/')
  assert.equal(visitPath('/Weather-forecasting/c/seoul/', ''), '/Weather-forecasting/?ref=city')
  assert.equal(visitPath('/Weather-forecasting/c/seoul/', '?ref=share&d=1'), '/Weather-forecasting/?ref=share')
  assert.equal(visitPath('/Weather-forecasting/', '?ref=share'), '/Weather-forecasting/?ref=share')
})
