// 지역 고르기 상태 — 즐겨찾기 목록, 지금 보는 지역, 기본 지역, 검색·공유 링크로 보는 임시 지역
import { useState, type Dispatch, type SetStateAction } from 'react'
import { addPlace, movePlace, reorderPlaces } from './favoriteList'
import { loadFavorites, loadHome, saveFavorites, saveHome, type Place } from './places'
import { cityFromPage, parseSharedPlace } from './sharePlace'
import type { ToastMsg } from './useToast'

export function usePlaces(setToast: Dispatch<SetStateAction<ToastMsg | null>>) {
  const [favorites, setFavorites] = useState<Place[]>(loadFavorites)
  /** 공유 링크(?lat=...&lon=...&place=...)로 들어온 임시 장소 */
  // 공유 링크의 지역이 먼저, 없으면 지역별 검색 페이지(/c/서울/ 등)의 도시
  const [initialShared] = useState<Place | null>(() => parseSharedPlace(location.search) ?? cityFromPage(document))
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (initialShared) return initialShared.id
    const home = loadHome()
    return home === 'current' || loadFavorites().some((f) => f.id === home) ? home : 'current'
  })
  const [homeId, setHomeId] = useState<string>(loadHome)
  /** 검색이나 공유 링크로 보는 임시 장소 (즐겨찾기 아님) */
  const [tempPlace, setTempPlace] = useState<Place | null>(initialShared)

  /** 즐겨찾기 목록을 바꾸고 저장한다 (바뀐 게 없으면 저장도 안 한다) */
  function updateFavorites(change: (prev: Place[]) => Place[]) {
    setFavorites((prev) => {
      const next = change(prev)
      if (next !== prev) saveFavorites(next)
      return next
    })
  }

  /** 지우고 몇 초 동안 되돌리기를 띄운다 — 지운 지역이 보던 곳·기본 지역이었으면 그것도 되돌린다 */
  function removeFavorite(id: string) {
    const prevList = favorites
    const removed = prevList.find((f) => f.id === id)
    if (!removed) return
    const prevSelected = selectedId
    const prevHome = homeId
    const next = prevList.filter((f) => f.id !== id)
    setFavorites(next)
    saveFavorites(next)
    if (selectedId === id) setSelectedId('current')
    if (homeId === id) {
      saveHome('current')
      setHomeId('current')
    }
    setToast({
      text: `‘${removed.name}’ 즐겨찾기에서 지웠어요`,
      undo: () => {
        setFavorites(prevList)
        saveFavorites(prevList)
        if (prevHome === id) {
          saveHome(id)
          setHomeId(id)
        }
        if (prevSelected === id) setSelectedId(id)
        setToast(null)
      },
    })
  }

  return {
    favorites,
    selectedId,
    setSelectedId,
    homeId,
    tempPlace,
    setTempPlace,
    addFavorite: (p: Place) => updateFavorites((prev) => addPlace(prev, p)),
    removeFavorite,
    moveFavorite: (id: string, dir: -1 | 1) => updateFavorites((prev) => movePlace(prev, id, dir)),
    reorderFavorites: (ids: string[]) => updateFavorites((prev) => reorderPlaces(prev, ids)),
    setHome: (id: string) => {
      saveHome(id)
      setHomeId(id)
    },
  }
}
