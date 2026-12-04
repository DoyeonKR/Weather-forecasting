// 메인 화면에 그릴 값 — 받은 날씨·기상청 관측·미세먼지·체감 보정으로 문구와 판정을 만든다 (순수 함수, 테스트 가능).
// 예전에는 App.tsx 그리는 코드 안에 흩어져 있어 "밤에는 내일 기준" 같은 규칙을 테스트할 수 없었다.
import type { Persona } from '../../supabase/functions/_shared/persona.ts'
import { todayAhead, yesterdaySameWindow } from './ahead'
import { GRADE_LABEL, type AirNow } from './air'
import { codeLabel, funTips, isSnowCode, tomorrowAlerts, warmerText } from './compare'
import { buildGlance } from './glance'
import { sunImpact, type Impact } from './impact'
import { ptyLabel, type KmaNow } from './kmaNow'
import { partnerPicks } from './partners'
import type { SectionKey } from './sections'
import { buildSummary } from './summary'
import { fmtPlaceDate } from './units'
import { matchWarnings, type WarnItem } from './warn'
import type { WeatherData } from './weather'
import { buildWeatherScene, observedSceneCode } from './weatherScene'

export interface AppViewInput {
  wx: WeatherData
  kmaNow: KmaNow | null
  air: AirNow | null
  warnItems: WarnItem[] | null
  /** 지역 이름 (loc.label) — 특보 지역 맞추기·대사 고르기 */
  placeLabel: string
  feelOffset: number
  persona: Persona
  nowMs: number
  /** 기기 시간대 (초) */
  deviceOffsetSec: number
}

/** 「날씨의 디테일」 접힌 줄 하나 */
export interface DetailLine {
  label: string
  impact: Impact | null
}

export function buildAppView({ wx, kmaNow, air, warnItems, placeLabel, feelOffset, persona, nowMs, deviceOffsetSec }: AppViewInput) {
  // 배경 테마·그림: 기상청 관측(PTY)이 강수를 잡으면 관측 기준으로 (비=61, 눈·진눈깨비=73)
  const sceneCode = observedSceneCode(wx.nowCode, kmaNow?.pty)
  // 현재 날씨 상태: 관측이 강수를 잡으면 관측값 우선, 아니면 모델 라벨
  const now = ptyLabel(kmaNow?.pty ?? null) ?? codeLabel(wx.nowCode)
  /** 기상청 실황의 "지금 비" (모르면 null) */
  const raining = kmaNow ? (kmaNow.pty ?? 0) > 0 || (kmaNow.rn1 ?? 0) > 0 : null
  // 시간대별 그래프 "비" 줄이 예보 양 0이어도 지금 비를 말하게. 강수형태(PTY) 3 눈 · 7 눈날림 → 눈 그림
  const observedRain = kmaNow ? { raining: !!raining, rn1: kmaNow.rn1 ?? null, snow: kmaNow.pty === 3 || kmaNow.pty === 7 } : null
  // 실용 멘트·추천·강수확률 칸은 "오늘 남은 시간" 기준 (지나간 비로 우산을 권하지 않게)
  const ahead = todayAhead(wx)
  // 비교 카드의 비는 어제도 같은 시간대(지금~자정)로 잘라야 공정하다
  const yestWindow = yesterdaySameWindow(wx)
  // 눈·어는 비가 온 날은 그친 뒤에도 밤에 다시 언다 → 빙판 판단만은 하루 전체 코드를 쓴다
  const iceDay = isSnowCode(wx.today.code) || [56, 57, 66, 67].includes(wx.today.code)
  const tipToday = iceDay && wx.today.tmin <= 0 ? { ...ahead, code: wx.today.code } : ahead
  // 저녁 8시부터는 오늘 낮 얘기 대신 "내일의 준비" — 오늘을 기준(어제 자리)으로 내일을 본다
  const prepTomorrow = wx.nowHourLocal >= 20
  // 내일 아침(6~9시) 미세먼지 예보 — 밤에는 "지금" 대신 이걸 말한다
  const airTomorrow = air?.tomorrowMorning?.grade ?? null
  const tips = funTips({ today: tipToday, yesterday: wx.yesterday, uvMax: wx.uvMaxToday, airGrade: air?.grade ?? null, feelOffset })
  const prepTips = prepTomorrow
    ? funTips({
        today: wx.tomorrow,
        yesterday: wx.today,
        uvMax: wx.uvMaxTomorrow ?? null,
        airGrade: airTomorrow, // 내일 아침 예보 (없으면 null)
        feelOffset,
        forTomorrow: true,
      })
    : tips
  const picks = prepTomorrow
    ? partnerPicks({ today: wx.tomorrow, uvMax: wx.uvMaxTomorrow ?? null })
    : partnerPicks({ today: ahead, uvMax: wx.uvMaxToday })
  // 첫 화면 효과는 현재 풍속(기상청 m/s → km/h)을 우선한다
  const windNow = kmaNow?.wsd != null ? kmaNow.wsd * 3.6 : wx.nowWind
  const scene = buildWeatherScene(sceneCode, wx.nowIsDay, windNow, wx.nowGust)
  // 첫 화면 한눈에: 우산·옷·마스크 판정 + 한 줄 결론 (밤에는 내일 기준, 내일의 준비와 같은 기준)
  const glanceArgs = {
    persona,
    seed: `${wx.week[0]?.date ?? ''}|${placeLabel}`,
    uvMax: prepTomorrow ? wx.uvMaxTomorrow ?? null : wx.uvMaxToday,
    day: prepTomorrow ? wx.tomorrow : tipToday,
    forTomorrow: prepTomorrow,
    airGrade: prepTomorrow && airTomorrow !== null ? airTomorrow : air?.grade ?? null,
    airTomorrow: prepTomorrow && airTomorrow !== null,
    feelOffset,
  }
  const glance = buildGlance(glanceArgs)
  const tomorrowLabel = codeLabel(wx.tomorrow.code)
  const summary = buildSummary({ glance, forTomorrow: prepTomorrow, wx, raining, nowMs, deviceOffsetSec })
  const delta = wx.nowTemp - wx.yesterdaySameHour
  const trend: 'warmer' | 'cooler' | 'same' = delta >= 0.5 ? 'warmer' : delta <= -0.5 ? 'cooler' : 'same'

  const prepLead = prepTips.find((t) => t.kind !== 'clothes') ?? prepTips[0]
  const details: Partial<Record<SectionKey, DetailLine>> = {
    air: air
      ? {
          label: '미세먼지',
          impact: {
            value: GRADE_LABEL[air.grade],
            sub: `초미세 ${Math.round(air.pm25)} · 미세 ${Math.round(air.pm10)}㎍`,
            tone: air.grade === 3 ? 'alert' : air.grade === 2 ? 'warn' : 'ok',
          },
        }
      : undefined,
    prep:
      prepTips.length > 0 || picks.length > 0
        ? {
            label: prepTomorrow ? '내일의 준비' : '오늘의 준비',
            impact: {
              value: prepLead?.title ?? '추천 보기',
              sub: prepTomorrow ? '밤이라 내일 기준으로 골랐어요' : prepTips.length > 1 ? `외 ${prepTips.length - 1}가지 더` : '오늘 기준',
              tone: 'info',
            },
          }
        : undefined,
    compare: { label: '어제와 비교', impact: { value: warmerText(delta), sub: '어제 같은 시각 기준 · 기온·강수·바람 자세히', tone: 'info' } },
    sun: { label: '해', impact: sunImpact(wx, nowMs, deviceOffsetSec) },
    places: {
      label: '지역 비교',
      impact: { value: '비교하기', sub: `${placeLabel.replace(' (기본 위치)', '')} 기준`, tone: 'info' },
    },
  }

  return {
    sceneCode,
    now,
    raining,
    observedRain,
    ahead,
    yestWindow,
    prepTomorrow,
    tips,
    prepTips,
    picks,
    windNow,
    scene,
    glanceArgs,
    glance,
    alerts: tomorrowAlerts(wx.tomorrow, wx.today),
    tomorrowLabel,
    summary,
    trend,
    details,
    warnHits: warnItems ? matchWarnings(warnItems, placeLabel) : [],
    /** 날씨 카드 맨 위 날짜 — 고른 지역의 현지 날짜 */
    dateLabel: fmtPlaceDate(nowMs, wx.utcOffsetSec, deviceOffsetSec),
  }
}

export type AppView = ReturnType<typeof buildAppView>
