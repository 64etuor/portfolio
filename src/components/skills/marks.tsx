// 점검표의 펜 자국 — 작업실(3D) 클립보드 종이(workspace/textures drawChecklist)의 체크 칸 · 점 눈금과 같은 모양.

/** 칸 하나 + 펜으로 그은 체크. 체크는 종이가 놓일 때 줄 순서(--i)대로 그어진다(skills.module.css .check) */
export function CheckMark({ className, i = 0 }: { className?: string; i?: number }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="24" height="24" aria-hidden focusable="false" style={{ ['--i' as string]: i }}>
      <rect x="2" y="5" width="16" height="16" rx="1" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M5.6 13.4 9.4 17.6 21.4 2.6" pathLength={1} fill="none" stroke="var(--sk-pen)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** 점 눈금 — 작업 개수만큼 채운다(가장 많은 영역이 7) */
const TALLY_MAX = 7

export function Tally({ n, className }: { n: number; className?: string }) {
  return (
    <span className={className} aria-hidden>
      {Array.from({ length: TALLY_MAX }, (_, i) => (
        <i key={i} data-on={i < n ? '' : undefined} />
      ))}
    </span>
  )
}

/** 양식 칸 — 인쇄된 이름표 + 펜으로 써 넣은 값 */
export function Field({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={className}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

/**
 * 작업실에서 줌인해 넘어오는 중이면(위에 3D 사진이 얹혀 있다) 체크를 이미 그어진 채로 둔다 —
 * 사진 속 종이엔 체크가 있으니, 걷히는 순간 지워졌다 다시 그어지면 「바뀌는」 게 보인다. 칠하기 전(커밋 단계)에 정한다.
 */
export function settleOnHandoff(el: HTMLElement | null) {
  if (el && document.documentElement.dataset.deskHandoff) el.dataset.settled = ''
}
