// 오늘(밤에는 내일)의 준비 — 챙길 것 추천, 체감 묻기, 추천 상품 링크
// 날씨 카드 하나에 다 넣었더니 모바일에서 첫 카드만 1,500px 가 넘었다. 그래서 따로 둔다
import { Backpack, CaretDown, CaretUp, CloudFog, CloudSun, Sun, Sunglasses, TShirt, Umbrella, Wind } from '../icons'
import type { AppView } from '../lib/appView'
import type { FeelVote } from '../lib/feel'
import type { UiIcon } from '../lib/weatherIcon'
import { FeelAsk } from './Extras'

function tipIcon(emoji: string): UiIcon {
  if (emoji === '😷') return CloudFog
  if ('🌧️☔☂️🌂🌦️💧'.includes(emoji)) return Umbrella
  if ('☀️🔥🥵🧴🕶️🌡️🌅'.includes(emoji)) return emoji.includes('🕶️') ? Sunglasses : Sun
  if ('💨🍃'.includes(emoji)) return Wind
  if ('👕🧥👚'.includes(emoji)) return TShirt
  return CloudSun
}

interface Props {
  view: Pick<AppView, 'prepTips' | 'picks' | 'prepTomorrow' | 'tips'>
  /** 설명 펼침 — 지역을 바꿔도 그대로 두려고 바깥에서 쥔다 */
  tipsOpen: boolean
  onToggleTips: () => void
  feelAnswered: boolean
  feelOffset: number
  onFeelVote: (v: FeelVote) => void
}

export default function PrepCard({ view: { prepTips, picks, prepTomorrow, tips }, tipsOpen, onToggleTips, feelAnswered, feelOffset, onFeelVote }: Props) {
  return (
    <section className="card prep-card">
      {prepTips.length > 0 && (
        <>
          <h2 className="section-title">
            {prepTomorrow ? '내일의 준비' : '오늘의 준비'}
            {prepTomorrow && <small className="prep-note">밤이라 내일 기준으로 골랐어요</small>}
          </h2>
          <ul className="tips tips-visual">
            {prepTips.map((t) => {
              const TipIcon = tipIcon(t.emoji)
              return (
                <li key={t.title} className="tip">
                  <span className="tip-icon" aria-hidden>
                    <TipIcon size={38} weight="duotone" />
                  </span>
                  <div className="tip-text">
                    <div className="tip-title">{t.title}</div>
                    {tipsOpen && <div className="tip-body">{t.body}</div>}
                  </div>
                </li>
              )
            })}
          </ul>
          <button type="button" className="tips-more" aria-expanded={tipsOpen} onClick={onToggleTips}>
            {tipsOpen ? '설명 접기' : '설명 더 보기'} {tipsOpen ? <CaretUp size={14} aria-hidden /> : <CaretDown size={14} aria-hidden />}
          </button>
          <FeelAsk
            answered={feelAnswered}
            offset={feelOffset}
            onVote={onFeelVote}
            // 내일 체감 질문은 "오늘 보여준 옷차림" 기준 — 밤의 내일 추천으로 덮어쓰지 않는다
            todayClothes={tips.find((t) => t.kind === 'clothes')?.title ?? null}
          />
        </>
      )}
      {picks.length > 0 && (
        <div className="picks">
          {picks.map((p) => (
            <a key={p.url} className="pick-btn" href={p.url} target="_blank" rel="noreferrer">
              <Backpack size={17} aria-hidden /> {p.label}
            </a>
          ))}
        </div>
      )}
    </section>
  )
}
