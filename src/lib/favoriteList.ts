// 즐겨찾기 목록 바꾸기 — 순수 함수(테스트 가능). 저장(saveFavorites)과 화면 상태는 App 이 맡는다.
import type { Place } from './places'

/** 끝에 더한다. 이미 있으면 그대로 */
export function addPlace(list: Place[], p: Place): Place[] {
  return list.some((f) => f.id === p.id) ? list : [...list, p]
}

/** 한 칸 앞(-1)·뒤(1)로. 끝을 넘으면 그대로 */
export function movePlace(list: Place[], id: string, dir: -1 | 1): Place[] {
  const i = list.findIndex((f) => f.id === id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

/** 길게 눌러 끌어 바꾼 순서(id 목록)대로. 목록에 없는 id 는 버린다 */
export function reorderPlaces(list: Place[], ids: string[]): Place[] {
  const map = new Map(list.map((f) => [f.id, f]))
  return ids.map((id) => map.get(id)).filter((f): f is Place => !!f)
}
