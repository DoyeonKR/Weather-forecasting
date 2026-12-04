// 알림 말투 — 푸시(서버)와 상단 배너(앱)가 같은 문구를 쓴다. 다른 파일에 의존하지 않는다.
// 배너 한 줄에 들어가도록 18자 안팎으로 쓴다.
export type Persona = 'default' | 'grandma' | 'bro' | 'community'
export type PersonaLine = 'umbrella' | 'snow' | 'mask' | 'cold' | 'hot' | 'uv' | 'coat' | 'light'

export const PERSONAS: { id: Persona; label: string }[] = [
  { id: 'default', label: '기본' },
  { id: 'grandma', label: '욕쟁이 할머니' },
  { id: 'bro', label: '동네 형' },
  { id: 'community', label: '커뮤니티' },
]

const LINES: Record<Persona, Record<PersonaLine, string>> = {
  default: {
    umbrella: '우산 챙기세요!',
    snow: '눈 소식이 있어요, 길 조심하세요!',
    mask: '마스크 챙기세요!',
    cold: '많이 추워요, 단단히 입으세요!',
    hot: '폭염이에요, 물 자주 드세요!',
    uv: '자외선이 강해요, 선크림 챙기세요!',
    coat: '겉옷 챙기세요!',
    light: '얇은 옷이 좋아요!',
  },
  grandma: {
    umbrella: '우산 안 챙기면 등짝 맞는다 이놈아!',
    snow: '눈길에 자빠지면 뼈 나간다 이놈아!',
    mask: '마스크 써라, 목구멍 썩는다 이놈아!',
    cold: '동태 된다, 꽁꽁 껴입어라 이놈아!',
    hot: '쪄 죽는다, 물 퍼마셔라 이 화상아!',
    uv: '선크림 처발라라 이 육시랄 놈아!',
    coat: '겉옷 안 걸치면 혼난다 이 화상아!',
    light: '껴입으면 쪄 죽는다 이 미련한 놈아!',
  },
  bro: {
    umbrella: '야 우산 챙겨라, 젖으면 형은 모른다',
    snow: '눈 온다, 넘어지면 개쪽이다 진짜',
    mask: '공기 개판이다, 마스크 무조건 써라',
    cold: '개춥다, 단디 안 입으면 얼어 죽는다',
    hot: '개덥다, 물 안 마시면 쓰러진다 진짜',
    uv: '해 미쳤다, 선크림 안 바르면 끝이다',
    coat: '겉옷 챙겨라, 형 말 두 번 안 한다',
    light: '얇게 입어라, 껴입으면 손해다',
  },
  community: {
    umbrella: '우산 없으면 물미역 엔딩 확정 ㄷㄷ',
    snow: '눈 옴 ㄷㄷ 꽈당하면 레전드 짤 됨',
    mask: '공기 실화냐 마스크 안 쓰면 트롤임',
    cold: '냉동고 실화냐 패딩 없으면 사망',
    hot: '태양 미쳤음 물 없으면 그냥 익음',
    uv: '선크림 안 바르면 얼굴 2톤 됨 ㄷㄷ',
    coat: '겉옷 두고 가면 100% 후회각 ㄹㅇ',
    light: '얇게 입어도 됨, 껴입으면 사우나임',
  },
}

export function isPersona(v: unknown): v is Persona {
  return v === 'default' || v === 'grandma' || v === 'bro' || v === 'community'
}

export function say(persona: unknown, line: PersonaLine): string {
  return LINES[isPersona(persona) ? persona : 'default'][line]
}
