// hls.js 의 가벼운 판(자막·다중 음성 없음)은 타입이 따로 없다 — 본판 타입을 그대로 쓴다
declare module 'hls.js/light' {
  export * from 'hls.js'
  export { default } from 'hls.js'
}
