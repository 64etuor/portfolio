// 전화기에 남기는 메시지 — 보내기 전에(폼) · 받기 전에(서버) 같은 잣대로 거른다.
// 사람이 쓴 짧은 말은 통과시키고, 자판을 마구 친 글 · 같은 글자 되풀이 · 자모만 · 링크 뭉치는 막는다.

export const MESSAGE_MIN = 6
export const MESSAGE_MAX = 1000
export const REPLY_MAX = 200

export type Verdict = { ok: true } | { ok: false; reason: 'short' | 'long' | 'noise' | 'links' }

const HANGUL = /[가-힣]/g
const JAMO = /[ㄱ-ㅎㅏ-ㅣ]/g
const LATIN = /[a-z]/gi
const URL = /(https?:\/\/|www\.)\S+/gi

const count = (s: string, re: RegExp) => s.match(re)?.length ?? 0

/** 라틴 낱말 하나가 자판 마구 치기로 보이는가 — 모음이 거의 없거나 자음이 다섯 넘게 이어진다 */
function mashedWord(w: string) {
  if (w.length < 5) return false
  const vowels = count(w, /[aeiouy]/gi)
  return vowels / w.length < 0.2 || /[^aeiouy\W\d_]{5,}/i.test(w)
}

export function judge(raw: string): Verdict {
  const text = raw.trim()
  if (text.length > MESSAGE_MAX) return { ok: false, reason: 'long' }
  const links = count(text, URL)
  const body = text.replace(URL, ' ')
  const letters = count(body, HANGUL) + count(body, LATIN)
  if (links >= 2 || (links >= 1 && letters < 10)) return { ok: false, reason: 'links' }
  if (text.length < MESSAGE_MIN || letters < 4) return { ok: false, reason: 'short' }

  const squeezed = body.replace(/\s+/g, '')
  // ㅋㅋㅋ · ㅁㄴㅇㄹ — 자모가 글자의 절반을 넘는다
  if (count(squeezed, JAMO) > letters) return { ok: false, reason: 'noise' }
  // 같은 글자 되풀이 — 「아아아아아아」, 「!!!!!!!!」
  if (/(.)\1{5,}/u.test(squeezed) && new Set(squeezed).size <= 3) return { ok: false, reason: 'noise' }
  // 쓰인 글자 가짓수가 너무 적다(길이 12 넘는데 서로 다른 글자 다섯 이하)
  if (squeezed.length > 12 && new Set(squeezed.toLowerCase()).size <= 5) return { ok: false, reason: 'noise' }
  // 라틴 낱말이 대부분 자판 마구 치기(한글이 거의 없을 때만)
  const words = body.match(/[a-z]+/gi) ?? []
  if (count(body, HANGUL) < 2 && words.length) {
    const long = words.filter((w) => w.length >= 5)
    if (long.length && long.filter(mashedWord).length / long.length >= 0.5) return { ok: false, reason: 'noise' }
  }
  return { ok: true }
}

/** 답장 받을 곳 — 비우면 된다. 적었으면 길이만 본다(메일 · 전화 · 아이디 아무거나) */
export function judgeReply(raw: string) {
  return raw.trim().length <= REPLY_MAX
}

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())
