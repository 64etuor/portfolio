// 작업실 셸의 작은 그림 — 16×16 선 그림 하나의 말투(굵기 1.4 · 둥근 끝).
import type { ZoneIcon } from '@/lib/desk/zones'

const STROKE = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

/** 물건마다의 표시 — 유리 키 윗면 그림을 납작하게 옮긴 것 */
export function ZoneGlyph({ icon, size = 16 }: { icon: ZoneIcon; size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden {...STROKE}>
      {icon === 'film' && (
        <>
          <rect x="2" y="2.5" width="12" height="8.5" rx="1.4" />
          <path d="M6 13.5h4M8 11v2.5M7 5.2v3l2.6-1.5z" />
        </>
      )}
      {icon === 'gantt' && <path d="M2.5 3.5h6M5 7.5h6.5M7.5 11.5h6M2.5 2v12" />}
      {icon === 'scenes' && (
        <>
          <rect x="2" y="2.5" width="5" height="5" rx=".6" />
          <rect x="9" y="3.5" width="5" height="5" rx=".6" />
          <rect x="4.5" y="9.5" width="5" height="4.5" rx=".6" />
        </>
      )}
      {icon === 'skills' && (
        <>
          <rect x="3" y="2.8" width="10" height="11.4" rx="1.2" />
          <path d="M6 2.8V2h4v.8M5.6 7h4.8M5.6 9.6h4.8M5.6 12h2.6" />
        </>
      )}
      {icon === 'resume' && (
        <>
          <path d="M4 1.8h5.5L12.5 5v9.2H4z" />
          <path d="M9.5 1.8V5h3M6.2 8h4.2M6.2 10.4h4.2" />
        </>
      )}
    </svg>
  )
}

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
