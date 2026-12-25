import { describe, expect, it } from 'vitest'
import { judge } from './filter'

describe('전화기 메시지 거르기', () => {
  it.each([
    '포트폴리오 잘 봤습니다. 채용 관련해서 이야기 나누고 싶어요.',
    '안녕하세요! 커피챗 가능할까요?',
    'Loved the desk scene — are you open to freelance work?',
    'Hi, quick question about Realish',
    '협업 문의드려요',
    'Great work 👍',
  ])('사람이 쓴 말은 통과: %s', (m) => {
    expect(judge(m)).toEqual({ ok: true })
  })

  it.each([
    ['ㅋㅋㅋㅋㅋㅋㅋㅋ', 'short'],
    ['ㅁㄴㅇㄹㅁㄴㅇㄹ 아', 'short'],
    ['ㅋㅋㅋㅋㅋㅋ 진짜 웃기네요ㅋㅋㅋㅋㅋㅋㅋ', 'noise'],
    ['asdfghjkl qwrtyp', 'noise'],
    ['zxcvbnm sdfghj kkkkkk', 'noise'],
    ['아아아아아아아아아아', 'noise'],
    ['hahahahahahahahaha', 'noise'],
    ['test', 'short'],
    ['.....', 'short'],
    ['buy now http://a.example http://b.example', 'links'],
    ['https://spam.example', 'links'],
  ])('의미 없는 글은 막는다: %s', (m, reason) => {
    expect(judge(m)).toEqual({ ok: false, reason })
  })

  it('너무 길면 막는다', () => {
    expect(judge('가'.repeat(1001))).toEqual({ ok: false, reason: 'long' })
  })
})
