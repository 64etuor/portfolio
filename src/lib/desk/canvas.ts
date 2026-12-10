// 캔버스 그림의 공용 재료 — 작업실(three)과 실제 페이지(/scenes)가 함께 쓴다. three 없이 캔버스만 쓴다.

export const FONT_MONO = "'JetBrains Mono', 'Pretendard Variable', monospace"
export const FONT_SERIF = "'Playfair Display', 'Noto Serif KR', 'Pretendard Variable', serif"
export const HAND = "'Nanum Pen Script', 'Pretendard Variable', cursive"

/** 결정적 난수(같은 씨앗 → 같은 그림) */
export function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return ((s >>> 0) % 100000) / 100000
  }
}

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
