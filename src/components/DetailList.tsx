// 「날씨의 디테일」 — 한 줄씩 접어 두고 누르면 그 섹션을 펼친다. 순서는 설정에서 바꾼 순서
import type { ReactNode } from 'react'
import { ArrowsLeftRight, Backpack, CaretDown, Leaf, MapPin, SunHorizon } from '../icons'
import type { DetailLine } from '../lib/appView'
import { SECTION_LABEL, type SectionKey } from '../lib/sections'
import type { UiIcon } from '../lib/weatherIcon'
import { SectionBoundary } from './ErrorBoundary'

const ICON: Partial<Record<SectionKey, UiIcon>> = { air: Leaf, prep: Backpack, compare: ArrowsLeftRight, sun: SunHorizon, places: MapPin }

interface Props {
  order: SectionKey[]
  lines: Partial<Record<SectionKey, DetailLine>>
  airGrade: number | undefined
  trend: 'warmer' | 'cooler' | 'same'
  render: (key: SectionKey) => ReactNode
}

export default function DetailList({ order, lines, airGrade, trend, render }: Props) {
  return (
    <section className="journal-details card" aria-labelledby="details-title">
      <header className="journal-heading">
        <h2 id="details-title">날씨의 디테일</h2>
      </header>
      {order.map((key) => {
        const info = lines[key]
        const Icon = ICON[key]
        if (!info?.impact || !Icon) return null
        return (
          <details
            key={key}
            className={`journal-detail tone-${info.impact.tone}`}
            data-detail={key}
            data-jump={key}
            data-air-grade={key === 'air' ? airGrade : undefined}
            data-trend={key === 'compare' ? trend : undefined}
          >
            <summary>
              <Icon size={22} weight="regular" aria-hidden />
              <span className="journal-detail-copy">
                <b>{info.label}</b>
              </span>
              <span className="journal-detail-value">{info.impact.value}</span>
              <CaretDown size={17} className="journal-detail-caret" aria-hidden />
            </summary>
            <div className="journal-detail-body" aria-label={SECTION_LABEL[key]}>
              <SectionBoundary name={key}>{render(key)}</SectionBoundary>
            </div>
          </details>
        )
      })}
    </section>
  )
}
