// 날씨 알림 기준 지역과 말투 — 웹 푸시 구독과 안드로이드 앱 알림을 같은 값에 맞춘다
import { useEffect, useMemo, useState } from 'react'
import type { Persona } from '../../supabase/functions/_shared/persona.ts'
import { syncAppNotify } from './appNotify'
import { notifyPlace, type NotifyPlace } from './notifyPlace'
import type { Place } from './places'
import { getPushAlerts, readPersonaSync, syncNotifyPlace } from './push'
import { useVoice } from './useVoice'

export function useNotifySetup(homeId: string, favorites: Place[], currentFix: NotifyPlace | null) {
  /** 설정 밖(안내 팝업)에서 알림을 켜면 올린다 → 설정이 상태를 다시 읽는다 */
  const [notifySignal, setNotifySignal] = useState(0)
  // 날씨 알림 기준 지역 = 기본 지역 (화면에서 둘러보는 지역이 아니다). 이미 켜 둔 알림도 여기에 맞춘다 —
  // 앱을 열 때, 기본 지역·즐겨찾기·현재 위치가 바뀔 때. 예전에 서울로 굳은 구독도 이걸로 고쳐진다
  const pushPlace = useMemo(() => notifyPlace(homeId, favorites, currentFix), [homeId, favorites, currentFix])
  useEffect(() => {
    void syncNotifyPlace(pushPlace)
  }, [pushPlace, notifySignal])
  // 앱 전체 말투 (서버 저장은 설정 화면에서, 화면 적용은 useVoice)
  const [persona, setPersona] = useState<Persona>(readPersonaSync)
  // 안드로이드 앱: 앱이 직접 만드는 알림도 같은 기준 지역·말투로 (켜져 있으면 알람도 다시 건다)
  useEffect(() => {
    syncAppNotify(pushPlace, persona)
  }, [pushPlace, persona])
  useEffect(() => {
    getPushAlerts().then((a) => {
      setPersona(a.persona)
      // 예전 버전에서 고른 말투는 캐시에만 있다 → 다음 실행부터 깜빡이지 않게 사본을 채운다
      try {
        localStorage.setItem('eojeboda.persona', a.persona)
      } catch {
        // 무시
      }
    })
  }, [])
  useVoice(persona)
  return { pushPlace, persona, setPersona, notifySignal, bumpNotify: () => setNotifySignal((n) => n + 1) }
}
