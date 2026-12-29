// 순서 바꾸는 목록 — 왼쪽 손잡이를 끌거나 화살표를 누른다 (설정 > 화면 순서)
import { useRef, useState, type PointerEvent } from 'react'
import { ArrowDown, ArrowUp, DotsSixVertical } from '../icons'
import { dropIndex } from '../lib/blocks'

interface Props<T extends string> {
  items: T[]
  labels: Record<T, string>
  onMove: (from: number, to: number) => void
}

export default function OrderList<T extends string>({ items, labels, onMove }: Props<T>) {
  const listRef = useRef<HTMLUListElement>(null)
  const [drag, setDrag] = useState<T | null>(null)

  function grab(e: PointerEvent, key: T) {
    if (e.button !== 0) return
    e.preventDefault()
    // 줄은 옮겨질 때 화면에서 잠깐 떼어져 손가락을 놓친다 → 움직이지 않는 목록이 붙잡는다
    listRef.current?.setPointerCapture(e.pointerId)
    setDrag(key)
  }

  function move(e: PointerEvent) {
    if (!drag || !listRef.current) return
    const from = items.indexOf(drag)
    const middles = [...listRef.current.children]
      .filter((_, i) => i !== from)
      .map((el) => {
        const r = el.getBoundingClientRect()
        return r.top + r.height / 2
      })
    const to = dropIndex(middles, e.clientY)
    if (to !== from) onMove(from, to)
  }

  const drop = () => setDrag(null)

  return (
    <ul className={`order-list ${drag ? 'sorting' : ''}`} ref={listRef} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onLostPointerCapture={drop}>
      {items.map((k, i) => (
        <li key={k} className={drag === k ? 'dragging' : undefined}>
          <span className="order-grip" aria-hidden onPointerDown={(e) => grab(e, k)}>
            <DotsSixVertical size={20} weight="bold" />
          </span>
          <span className="order-name">{labels[k]}</span>
          <span className="order-btns">
            <button type="button" aria-label={`${labels[k]} 위로`} disabled={i === 0} onClick={() => onMove(i, i - 1)}>
              <ArrowUp size={16} aria-hidden />
            </button>
            <button type="button" aria-label={`${labels[k]} 아래로`} disabled={i === items.length - 1} onClick={() => onMove(i, i + 1)}>
              <ArrowDown size={16} aria-hidden />
            </button>
          </span>
        </li>
      ))}
    </ul>
  )
}
