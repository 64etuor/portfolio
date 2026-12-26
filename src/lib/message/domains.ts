// 회신 칸에 @ 를 적으면 슬쩍 떠서 고를 수 있는 메일 주소.
// @ 만 적었을 땐 그 말을 쓰는 곳에서 많이 쓰는 여섯, 철자를 더 적으면 나머지까지 맞는 것만(그 말의 목록이 먼저).
// daum.net · hanmail.net 은 로그인만 카카오로 옮겼고 주소는 그대로 오간다 — 둘 다 남긴다.

export type Locale = 'ko' | 'en'

const FIRST: Record<Locale, string[]> = {
  ko: ['gmail.com', 'naver.com', 'daum.net', 'hanmail.net', 'kakao.com', 'nate.com'],
  en: ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com', 'aol.com'],
}
const MORE = ['live.com', 'msn.com', 'me.com', 'mac.com', 'proton.me']
const ALL: Record<Locale, string[]> = {
  ko: [...new Set([...FIRST.ko, ...FIRST.en, ...MORE])],
  en: [...new Set([...FIRST.en, ...MORE, ...FIRST.ko])],
}
/** 한 번에 보이는 수 */
export const SHOWN = 6

/** 지금 적힌 회신 칸에 띄울 주소들 — @ 가 없거나 둘이거나, 띄어 썼거나, 다 적었으면 빈 목록 */
export function suggestDomains(reply: string, locale: Locale): string[] {
  const at = reply.indexOf('@')
  if (at <= 0 || /\s/.test(reply)) return []
  const typed = reply.slice(at + 1).toLowerCase()
  if (typed.includes('@')) return []
  if (!typed) return FIRST[locale]
  return ALL[locale].filter((d) => d.startsWith(typed) && d !== typed).slice(0, SHOWN)
}

/** 고른 주소로 @ 뒤를 채운다 */
export const completeDomain = (reply: string, domain: string) => reply.slice(0, reply.indexOf('@') + 1) + domain
