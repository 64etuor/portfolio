// 작업실 셸의 작은 그림 — 16×16 선 그림 하나의 말투(굵기 1.4 · 둥근 끝).

const STROKE = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export function BackGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden {...STROKE} strokeWidth={1.5}>
      <path d="M9 3.5 4.5 8 9 12.5M5 8h8" />
    </svg>
  )
}

/** 해 ⇄ 달 — 해가 돌며 접히고 그 자리에 초승달이 돌아 들어온다(CSS 가 html[data-theme] 로 움직인다) */
export function SunMoonGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden className="desk-sunmoon">
      <g className="desk-sunmoon__sun">
        <circle cx="8" cy="8" r="3" fill="currentColor" />
        <path d="M8 1.2v1.5M8 13.3v1.5M1.2 8h1.5M13.3 8h1.5M3.2 3.2l1 1M11.8 11.8l1 1M3.2 12.8l1-1M11.8 4.2l1-1" {...STROKE} />
      </g>
      <path className="desk-sunmoon__moon" d="M9.6 2.2a6 6 0 1 0 4.4 8.6A5 5 0 0 1 9.6 2.2Z" fill="currentColor" />
    </svg>
  )
}

/** 인쇄기 — 위로 걸린 종이 · 둥근 몸통 · 아래로 나오는 종이 한 장(몸통 선은 나오는 종이 앞에서 끊는다) */
export function PrintGlyph() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden {...STROKE}>
      <path d="M4.5 5.5v-3h7v3" />
      <path d="M4.5 11.5h-.9A1.6 1.6 0 0 1 2 9.9V7.1a1.6 1.6 0 0 1 1.6-1.6h8.8A1.6 1.6 0 0 1 14 7.1v2.8a1.6 1.6 0 0 1-1.6 1.6h-.9" />
      <path d="M4.5 9.5h7v4h-7z" />
    </svg>
  )
}
