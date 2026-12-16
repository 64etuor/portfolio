// 외관의 인쇄 순서와 숫자 단축키 순서를 함께 정의한다.
export const displayKeys = ['talk', 'voice', 'notes', 'polish', 'copy', 'send'] as const
export const frontKeys = ['assistant', 'keyboard', 'volume'] as const
export type MumuKey = (typeof displayKeys)[number] | (typeof frontKeys)[number]

export const pages = ['APPS', 'WRITE', 'SYSTEM', 'MEDIA'] as const
export type DeckPage = (typeof pages)[number]
export const actions = {
  APPS: ['GitHub', 'Gmail', 'Calendar', 'Notion', 'Figma', 'YouTube'],
  WRITE: ['TALK', 'VOICE', 'NOTES', 'POLISH', 'COPIED', 'SENT'],
  SYSTEM: ['CPU', 'RAM', 'DISK', 'GPU', 'TEMP', 'NET'],
  MEDIA: ['PREV', 'PLAY', 'NEXT', 'DOWN', 'MUTE', 'UP'],
} as const
export type DeckAction = (typeof actions)[DeckPage][number] | 'LISTENING' | 'STT' | 'VOLUME'
export function resolveKey(page: DeckPage, key: MumuKey): DeckAction {
  if (key === 'assistant') return 'LISTENING'
  if (key === 'keyboard') return 'STT'
  if (key === 'volume') return 'VOLUME'
  return actions[page][displayKeys.indexOf(key)]
}
