// 외관의 인쇄 순서와 숫자 단축키 순서를 함께 정의한다.
export const displayKeys = ['talk', 'voice', 'notes', 'polish', 'copy', 'send'] as const
export const frontKeys = ['chatgpt', 'keyboard', 'volume'] as const
export type MumuKey = (typeof displayKeys)[number] | (typeof frontKeys)[number]
