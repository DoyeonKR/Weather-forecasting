// 현재 날씨 배경 테마에 맞는 브라우저 상태바 색(meta[name="theme-color"]).
// atmosphere.css 의 상단 하늘 그라디언트 시작색과 맞춰 iOS·안드로이드 상단바가 자연스럽게 이어지게 한다.
const THEME_META_COLOR: Record<string, string> = {
  'bg-clear-day': '#92bddd',
  'bg-partly-day': '#92bddd',
  'bg-clear-night': '#13233f',
  'bg-cloudy': '#56718b',
  'bg-rain': '#56718b',
  'bg-thunder': '#252e4d',
  'bg-snow': '#8fa9c2',
  'bg-fog': '#96acb8',
  'bg-loading': '#f4f4f2',
}

export function themeMetaColor(theme: string): string {
  return THEME_META_COLOR[theme] ?? '#f4f4f2'
}
