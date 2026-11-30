// 지역 vs 지역 비교 — 현재 날씨와 1주일치를 나란히
import { useRef, useState } from 'react'
import { fetchWeather, type WeatherData } from '../lib/weather'
import { searchPlaces, type Place } from '../lib/places'
import { codeLabel, round1 } from '../lib/compare'
import { MapPin } from '@phosphor-icons/react'
import WeatherArtwork from './WeatherArtwork'

interface Props {
  baseLabel: string
  baseWx: WeatherData
  favorites: Place[]
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** 받침 유무에 따라 이/가 선택 */
function iGa(name: string): string {
  const code = name.charCodeAt(name.length - 1)
  if (code < 0xac00 || code > 0xd7a3) return '이'
  return (code - 0xac00) % 28 === 0 ? '가' : '이'
}

export default function ComparePlaces({ baseLabel, baseWx, favorites }: Props) {
  const [other, setOther] = useState<Place | null>(null)
  const [otherWx, setOtherWx] = useState<WeatherData | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [query, setQuery] = useState('')
  const [searchedQuery, setSearchedQuery] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [busy, setBusy] = useState(false)
  const [searchError, setSearchError] = useState(false)
  // 비교 지역을 연달아 눌렀을 때 먼저 시작한 요청이 나중 결과를 덮어쓰지 않도록
  const pickSeq = useRef(0)
  const searchSeq = useRef(0)

  async function pick(p: Place) {
    const seq = ++pickSeq.current
    setQuery('')
    setSearchedQuery('')
    setResults([])
    setOther(p)
    setLoading(true)
    setLoadError(false)
    try {
      const data = await fetchWeather(p.lat, p.lon)
      if (seq !== pickSeq.current) return
      setOtherWx(data)
      setLoadError(false)
    } catch {
      if (seq !== pickSeq.current) return
      setOtherWx(null)
      setLoadError(true)
    } finally {
      if (seq === pickSeq.current) setLoading(false)
    }
  }

  async function runSearch() {
    const q = query.trim()
    if (!q || busy) return
    const seq = ++searchSeq.current
    setBusy(true)
    setSearchError(false)
    setSearchedQuery(q)
    setResults([])
    try {
      const found = await searchPlaces(q)
      if (seq !== searchSeq.current) return
      setResults(found)
    } catch {
      if (seq !== searchSeq.current) return
      setResults([])
      setSearchError(true)
    } finally {
      if (seq === searchSeq.current) setBusy(false)
    }
  }

  const shortBase = baseLabel.replace(' (기본 위치)', '').split(' ').pop() ?? baseLabel

  return (
    <section className="card">
      <h2 className="section-title">지역 비교</h2>

      <div className="vs-pick">
        <span className="vs-base-chip">{shortBase}</span>
        <span className="muted small">vs</span>
        {favorites
          .filter((f) => f.name !== baseLabel)
          .map((f) => (
            <button
              key={f.id}
              type="button"
              className={`chip ${other?.id === f.id ? 'on' : ''}`}
              onClick={() => pick(f)}
            >
              {f.name}
            </button>
          ))}
      </div>
      <div className="search-row vs-search">
        <input
          value={query}
          onChange={(e) => {
            searchSeq.current++
            setQuery(e.target.value)
            setBusy(false)
            setSearchedQuery('')
            setResults([])
            setSearchError(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') runSearch()
          }}
          placeholder="비교할 지역 검색"
          aria-label="비교할 지역 검색"
          className="search-input"
          enterKeyHint="search"
        />
        <button type="button" className="search-btn" onClick={runSearch} disabled={busy || !query.trim()}>
          {busy ? '…' : '검색'}
        </button>
      </div>
      {searchError && !busy && (
        <p className="muted small search-error" role="status">검색 결과를 가져오지 못했어요. 연결을 확인해 주세요.</p>
      )}
      {!searchError && !busy && searchedQuery && results.length === 0 && (
        <p className="muted small" role="status">‘{searchedQuery}’ 검색 결과가 없어요. 시·구·동 이름으로 찾아보세요.</p>
      )}
      {results.length > 0 && (
        <ul className="search-results">
          {results.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => pick(r)}>
                <MapPin size={16} aria-hidden /> {r.name}
              </button>
            </li>
          ))}
        </ul>
      )}

      {loading && <p className="muted small">비교 데이터를 불러오는 중…</p>}
      {loadError && !loading && (
        <p className="muted small">그 지역 날씨를 불러오지 못했어요. 다시 선택해주세요.</p>
      )}

      {other && otherWx && !loading && (
        <>
          <div className="vs-now">
            <div className="vs-col">
              <span className="vs-name a">{shortBase}</span>
              <span className="vs-emoji" aria-hidden>
                <WeatherArtwork label={codeLabel(baseWx.nowCode).label} isDay={baseWx.nowIsDay} size={56} />
              </span>
              <span className="vs-temp">{round1(baseWx.nowTemp)}°</span>
              <span className="muted small">
                체감 {round1(baseWx.nowApparent)}° · 습도 {Math.round(baseWx.nowHumidity)}%
              </span>
            </div>
            <div className="vs-mid">
              {(() => {
                const d = round1(baseWx.nowTemp - otherWx.nowTemp)
                if (Math.abs(d) < 0.5) return <span className="delta same">비슷</span>
                return (
                  <span className={`delta ${d > 0 ? 'up' : 'down'}`}>
                    {shortBase}
                    {iGa(shortBase)} {Math.abs(d)}° {d > 0 ? '높음' : '낮음'}
                  </span>
                )
              })()}
            </div>
            <div className="vs-col">
              <span className="vs-name b">{other.name}</span>
              <span className="vs-emoji" aria-hidden>
                <WeatherArtwork label={codeLabel(otherWx.nowCode).label} isDay={otherWx.nowIsDay} size={56} />
              </span>
              <span className="vs-temp">{round1(otherWx.nowTemp)}°</span>
              <span className="muted small">
                체감 {round1(otherWx.nowApparent)}° · 습도 {Math.round(otherWx.nowHumidity)}%
              </span>
            </div>
          </div>

          <div className="vs-legend">
            <span>
              <i className="vs-dot a" /> {shortBase}
            </span>
            <span>
              <i className="vs-dot b" /> {other.name}
            </span>
          </div>
          <ul className="vs-week">
            {(() => {
              const all = [...baseWx.week, ...otherWx.week]
              const lo = Math.floor(Math.min(...all.map((d) => d.stats.tmin))) - 1
              const hi = Math.ceil(Math.max(...all.map((d) => d.stats.tmax))) + 1
              const span = hi - lo
              const x = (t: number) => ((t - lo) / span) * 100
              const otherByDate = new Map(otherWx.week.map((d) => [d.date, d.stats]))
              return baseWx.week.map((d, i) => {
                // 시간대가 다른 지역도 같은 날짜끼리 비교 (인덱스 정렬 금지)
                const oStats = otherByDate.get(d.date)
                if (!oStats) return null
                const dt = new Date(`${d.date}T00:00:00`)
                const dayName = i === 0 ? '오늘' : WEEKDAYS[dt.getDay()]
                const bar = (s: { tmin: number; tmax: number }, cls: string) => (
                  <div className="vs-track">
                    <span className="vs-min">{Math.round(s.tmin)}°</span>
                    <div className="range-track vs-range" role="img" aria-label={`${cls === 'today' ? shortBase : other.name} ${d.date}, 최저 ${Math.round(s.tmin)}도, 최고 ${Math.round(s.tmax)}도`}>
                      <div
                        className={`range-bar ${cls}`}
                        style={{
                          left: `${x(s.tmin)}%`,
                          width: `${Math.max(x(s.tmax) - x(s.tmin), 4)}%`,
                        }}
                      />
                    </div>
                    <span className="vs-max">{Math.round(s.tmax)}°</span>
                  </div>
                )
                return (
                  <li key={d.date}>
                    <span className="vs-day">{dayName}</span>
                    <div className="vs-bars">
                      {bar(d.stats, 'today')}
                      {bar(oStats, 'other')}
                    </div>
                  </li>
                )
              })
            })()}
          </ul>
        </>
      )}
    </section>
  )
}
