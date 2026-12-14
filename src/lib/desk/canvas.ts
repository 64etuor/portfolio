// 캔버스 그림의 공용 재료 — 작업실(three)과 실제 페이지(/scenes)가 함께 쓴다. three 없이 캔버스만 쓴다.

export const FONT_MONO = "'JetBrains Mono', 'D2Coding', 'Pretendard Variable', monospace"
/** 작은 글(폰 키 라벨) — 모노보다 획이 단순해 몇 px 에서도 읽힌다(I 에 가로획이 없다) */
export const FONT_SANS = "'Pretendard Variable', 'Pretendard', sans-serif"
export const FONT_SERIF = "'Playfair Display', 'Noto Serif KR', 'Pretendard Variable', serif"
/** 보드의 손글씨 — 가는 연필 글씨(Reenie Beanie, 라틴만 · 한글은 Pretendard 로). 같은 크기에서 글자가 작게 앉아 HAND_SCALE 만큼 키워 쓴다 */
export const HAND = "'Reenie Beanie', 'Pretendard Variable', cursive"
export const HAND_SCALE = 1.22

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
