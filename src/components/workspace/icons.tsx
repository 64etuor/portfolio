// 작업실 HTML 위에 뜨는 작은 그림 — 음표 · 이퀄라이저 · 물건 아이콘
import styles from './Workspace.module.css'

/** 울리는 동안 판에서 차례로 살짝 떠오르는 음표 셋 — 홑음표 · 잇단음표를 섞는다 */
export const NOTE_KINDS = ['one', 'two', 'one'] as const

export function Note({ kind }: { kind: 'one' | 'two' }) {
  return (
    <svg className={styles.note} viewBox="0 0 24 24">
      {kind === 'one' ? (
        <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" />
      ) : (
        <>
          <path d="M9 18V5.5l11-2V16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="6.2" cy="18" r="3" />
          <circle cx="17.2" cy="16" r="3" />
        </>
      )}
    </svg>
  )
}

/** 음악이 흐르는 동안 이름표 글자 옆에서 출렁이는 막대 셋 */
export function Eq() {
  return (
    <span className={styles.eq}>
      <i />
      <i />
      <i />
    </span>
  )
}

/** 아이콘을 띄울 물건 — 창(낮 ⇄ 밤) · 게양대(언어) · 전화기(메일) · 명함 꽂이 · 시화 · 스크래치 노트(블로그는 메뉴 키가 있다) */
export const MARK_IDS = ['window', 'flag', 'phone', 'card', 'p1s', 'poem', 'note'] as const
/**
 * 떠 있는 아이콘 — 한 색의 굵고 둥근 선(끝 · 모서리 모두 둥글게), 모양은 최소로.
 * 창: 누르면 갈 쪽(낮이면 초승달, 밤이면 해) · 게양대: 지구 · 전화기: 편지 · 명함 꽂이: 명함 · 시화: 펼친 책 · 노트: 브라우저 창
 */
export function MarkIcon({ id, dark }: { id: (typeof MARK_IDS)[number]; dark: boolean }) {
  const shape =
    id === 'window' && !dark ? (
      <path d="M15.5 4.6A7.6 7.6 0 1 0 19.4 15a6 6 0 0 1-3.9-10.4Z" />
    ) : id === 'window' ? (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3.6v.4M12 20v.4M3.6 12h.4M20 12h.4M6.06 6.06l.28.28M17.66 17.66l.28.28M6.06 17.94l.28-.28M17.66 6.34l.28-.28" />
      </>
    ) : id === 'flag' ? (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M4.4 9.5h15.2M4.4 14.5h15.2M12 4c-2.2 2.3-3.2 5-3.2 8s1 5.7 3.2 8c2.2-2.3 3.2-5 3.2-8s-1-5.7-3.2-8Z" />
      </>
    ) : id === 'p1s' ? (
      <path d="m12 2 9 5v10l-9 5-9-5V7l9-5Zm-9 5 9 5 9-5m-9 5v10M7.5 4.5l9 5" />
    ) : id === 'poem' ? (
      <path d="M12 7.2C10.4 5.6 7.8 5 4 5.2v12.6c3.8-.2 6.4.4 8 2 1.6-1.6 4.2-2.2 8-2V5.2c-3.8-.2-6.4.4-8 2Zm0 0v12.6" />
    ) : id === 'note' ? (
      <>
        <rect x="3.2" y="4.8" width="17.6" height="14.4" rx="3" />
        <path d="M3.6 9.2h16.8M6.8 7h.01M9.4 7h.01" />
      </>
    ) : id === 'phone' ? (
      <>
        <rect x="3.6" y="6" width="16.8" height="12" rx="3.4" />
        <path d="m4.6 8 6.2 4.4a2 2 0 0 0 2.4 0L19.4 8" />
      </>
    ) : (
      <>
        <rect x="3.2" y="6" width="17.6" height="12" rx="3.4" />
        <circle cx="8.6" cy="11" r="1.6" />
        <path d="M13 10.2h3.8M13 13.8h2.6" />
      </>
    )
  return <svg viewBox="0 0 24 24">{shape}</svg>
}

/** 명함과 도면 파일에 공통으로 쓰는 다운로드 표시. 이름은 버튼이나 링크가 제공한다. */
export function DownloadIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M8 2.5v7.5M4.8 6.8 8 10l3.2-3.2M3.5 13h9" />
    </svg>
  )
}
