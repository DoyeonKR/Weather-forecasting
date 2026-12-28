// 자체 방문 집계 — Supabase 테이블에 익명 방문 1건 기록 (세션당 1회)
// anon 키는 공개용이며, RLS 로 기록(insert)만 허용되고 조회는 차단됨.

export const SB_URL = 'https://tqegatiuembcvphxmujl.supabase.co'
export const SB_ANON =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRxZWdhdGl1ZW1iY3ZwaHhtdWpsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI4ODgwMjMsImV4cCI6MjA5ODQ2NDAyM30.gEWhDmgJ5BVaobNobOP8LPZDeU_uIfYD4wE_ea1Rgmc'

function visitorId(): string {
  try {
    const KEY = 'eojeboda:vid'
    let id = localStorage.getItem(KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(KEY, id)
    }
    return id
  } catch {
    // 저장이 막힌 환경에서도 방문자끼리 겹치지 않게 임시 고유값을 쓴다
    return 'anon-' + Math.random().toString(36).slice(2, 12)
  }
}

/** KST 기준 오늘 날짜 (집계 단위) */
function kstDay(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10)
}

/** 방문 기록의 path — 루트 주소에 어디서 왔는지만 붙인다 */
export function visitPath(pathname: string, search: string): string {
  const city = /\/c\/[a-z-]+\/?$/.test(pathname)
  const root = city ? pathname.replace(/c\/[a-z-]+\/?$/, '') : pathname
  if (new URLSearchParams(search).get('ref') === 'share') return `${root}?ref=share`
  return city ? `${root}?ref=city` : root
}

const BOT_UA = /HeadlessChrome|Playwright|Puppeteer|Lighthouse|Yeti|Googlebot|Bingbot|BingPreview|Slurp|DuckDuckBot|Baiduspider|YandexBot|crawler|spider|\bbot\b/i

/** 자동화 브라우저·검색 봇은 실제 사용자 방문·이벤트 집계에서 뺀다 */
export function isAutomatedBrowser(ua = typeof navigator !== 'undefined' ? navigator.userAgent : '', webdriver = typeof navigator !== 'undefined' ? Boolean(navigator.webdriver) : false): boolean {
  return webdriver || BOT_UA.test(ua)
}

/** 앱 로드 시 1회 호출. 같은 브라우저 세션에서는 중복 기록하지 않음 */
export function trackVisit(): void {
  try {
    if (!import.meta.env.PROD || isAutomatedBrowser()) return // 개발·봇은 기록 안 함
    // 세션이 아니라 KST 날짜 기준. 홈 화면 앱을 계속 열어두는 사용자가 집계에서 빠지지 않게.
    const day = kstDay()
    const KEY = 'eojeboda:tracked'
    if (localStorage.getItem(KEY) === day) return
    localStorage.setItem(KEY, day)
    const isPwa =
      window.matchMedia('(display-mode: standalone)').matches ||
      ('standalone' in navigator && (navigator as { standalone?: boolean }).standalone === true)
    fetch(`${SB_URL}/rest/v1/weather_page_views`, {
      method: 'POST',
      headers: {
        apikey: SB_ANON,
        Authorization: `Bearer ${SB_ANON}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        session_id: visitorId(),
        // 공유 링크(?ref=share)·지역별 검색 페이지(/c/서울/ → ?ref=city)로 들어온 방문을 셀 수 있게. 정해진 값만 남긴다.
        // 지역 페이지는 주소가 한 단계 깊다 — 서버 쪽에 주소 모양 제한이 있을 수 있어 예전과 같은 모양으로 보낸다.
        path: visitPath(location.pathname, location.search),
        referrer: document.referrer.slice(0, 200) || null,
        is_pwa: isPwa,
        ua: navigator.userAgent.slice(0, 200),
      }),
      keepalive: true,
    })
      .then((res) => {
        // 저장에 실패했으면 다음 방문에 다시 시도할 수 있게 표시를 되돌린다
        if (!res.ok) localStorage.removeItem(KEY)
      })
      .catch(() => {
        try {
          localStorage.removeItem(KEY)
        } catch {
          // 무시
        }
      })
  } catch {
    // 집계 실패는 앱 동작에 영향 없음
  }
}

export interface VisitorCounts {
  /** 오늘(KST) 순 방문자 수 */
  today: number
  /** 집계를 시작한 2026-08-17 부터 매일의 today 를 모두 더한 값 */
  total: number
}

/** 오늘·누적 방문자 수. 실패 시 null (supabase/sql/weather_visits.sql) */
export async function fetchVisitorCounts(): Promise<VisitorCounts | null> {
  try {
    const res = await fetch(`${SB_URL}/rest/v1/rpc/weather_visitor_counts`, {
      method: 'POST',
      headers: {
        apikey: SB_ANON,
        Authorization: `Bearer ${SB_ANON}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    })
    if (!res.ok) return null
    const n = (await res.json()) as Partial<VisitorCounts> | null
    return typeof n?.today === 'number' && typeof n.total === 'number' ? { today: n.today, total: n.total } : null
  } catch {
    return null
  }
}

/**
 * 기능 사용 집계 — 어떤 버튼이 쓰이는지만 이름 없이 센다.
 * 위치·검색어 같은 내용은 보내지 않는다(props 에는 종류 구분값만).
 * 서버 쪽 name CHECK 목록과 맞춰야 한다 (supabase/sql/weather_events.sql).
 */
export type EventName =
  | 'share'
  | 'share_done'
  | 'search'
  | 'place_select'
  | 'notify_on'
  | 'notify_off'
  | 'rain_alert_on'
  | 'rain_alert_off'
  | 'refresh'
  | 'feel_vote'
  | 'hourly_scroll'
  | 'commute_set'
  | 'weather_fail'
  /** 요약 8칸 누름 { target } */
  | 'summary_tap'
  /** 말투 바꿈 { persona } */
  | 'persona_set'
  /** 설정 안내 팝업: 보여줌 / 설정 바로가기 / 다시 보지 않기 / 바로 알림 켜기 { result } */
  | 'nudge_shown'
  | 'nudge_go'
  | 'nudge_never'
  | 'nudge_notify'
  /** 홈 화면 설치 버튼 { result } */
  | 'install_prompt'
  /** 안드로이드 앱: 홈 화면 위젯 추가 창 { ok } */
  | 'widget_pin'
  /** 안드로이드 앱(APK) 받기 링크 { from } */
  | 'apk_download'
  /** 검색 결과에서 지역을 고름 (search 와 짝으로 본다) */
  | 'search_pick'
  /** 내 위치를 몰라 서울(기본 위치) 날씨를 보여줌 { asked: 「현재 위치」를 눌렀는데 실패했는지 } */
  | 'loc_fallback'

const lastSent = new Map<string, number>()

export function trackEvent(name: EventName, props?: Record<string, string | number | boolean>): void {
  try {
    if (!import.meta.env.PROD || isAutomatedBrowser()) return
    // 같은 동작을 연달아 누른 것은 한 번으로 (가로 스크롤처럼 여러 번 불리는 것 포함)
    const now = Date.now()
    if (now - (lastSent.get(name) ?? 0) < 1500) return
    lastSent.set(name, now)
    fetch(`${SB_URL}/rest/v1/weather_events`, {
      method: 'POST',
      headers: {
        apikey: SB_ANON,
        Authorization: `Bearer ${SB_ANON}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ session_id: visitorId(), name, props: props ?? null }),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // 집계 실패는 앱 동작에 영향 없음
  }
}
