// 점검표의 펜 자국 — 작업실(3D) 클립보드 종이(workspace/textures drawChecklist)의 체크 칸 · 점 눈금과 같은 모양.

/** 칸 하나 + 펜으로 그은 체크 */
export function CheckMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 20 20" width="20" height="20" aria-hidden focusable="false">
      <rect x="1.5" y="3.5" width="15" height="15" rx="1" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.7" />
      <path d="M4.5 11.2 8 15 18.5 1.8" fill="none" stroke="var(--sk-check)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** 점 눈금 — 작업 개수만큼 채운다(가장 많은 영역이 7) */
export function Tally({ n, max = 7, className }: { n: number; max?: number; className?: string }) {
  return (
    <span className={className} aria-hidden>
      {Array.from({ length: max }, (_, i) => (
        <i key={i} data-on={i < n ? '' : undefined} />
      ))}
    </span>
  )
}
