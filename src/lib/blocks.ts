// 메인 화면 큰 블록 순서 — 사용자가 설정 > 화면 순서에서 바꾼다 (localStorage)
import { fillOrder } from './sections'

export type BlockKey = 'cctv' | 'hero' | 'flow' | 'outlook' | 'details' | 'radar'

export const BLOCK_LABEL: Record<BlockKey, string> = {
  cctv: '동네 CCTV',
  hero: '지금 날씨',
  flow: '오늘의 흐름',
  outlook: '내일과 이번 주',
  details: '날씨의 디테일',
  radar: '비구름 레이더',
}

export const DEFAULT_BLOCKS: readonly BlockKey[] = ['cctv', 'hero', 'flow', 'outlook', 'details', 'radar']

// 예전 키 'eojeboda:sections' 에는 지금 쓰지 않는 옛 화면 순서가 남아 있다.
// 그걸 읽으면 바꾼 적 없는 사람의 화면이 갑자기 뒤섞이므로 새 키에 따로 둔다
const KEY = 'eojeboda:blocks'

export const normalizeBlocks = (list: unknown): BlockKey[] => fillOrder(list, DEFAULT_BLOCKS)

export function loadBlocks(): BlockKey[] {
  try {
    return normalizeBlocks(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return [...DEFAULT_BLOCKS]
  }
}

export function saveBlocks(order: BlockKey[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(order))
  } catch {
    // 저장이 막혀도 지금 화면에는 적용된다
  }
}

/** 끌고 있는 줄이 갈 자리: 다른 줄들의 가운데(위에서부터) 중 손가락보다 위에 있는 개수 */
export function dropIndex(otherMiddles: number[], y: number): number {
  return otherMiddles.filter((m) => m < y).length
}
