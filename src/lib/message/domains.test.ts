import { describe, expect, it } from 'vitest'
import { completeDomain, suggestDomains } from './domains'

describe('suggestDomains', () => {
  it('@ 앞에 아무것도 없거나 @ 가 없으면 띄우지 않는다', () => {
    expect(suggestDomains('', 'ko')).toEqual([])
    expect(suggestDomains('hello', 'ko')).toEqual([])
    expect(suggestDomains('@', 'ko')).toEqual([])
  })

  it('@ 만 적으면 그 말을 쓰는 곳에서 흔한 여섯', () => {
    expect(suggestDomains('hello@', 'ko')).toEqual(['gmail.com', 'naver.com', 'daum.net', 'hanmail.net', 'kakao.com', 'nate.com'])
    expect(suggestDomains('hello@', 'en')).toEqual(['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com', 'aol.com'])
  })

  it('철자를 더 적으면 해외 주소까지 맞는 것만 — 그 말의 목록이 먼저', () => {
    expect(suggestDomains('a@h', 'ko')).toEqual(['hanmail.net', 'hotmail.com'])
    expect(suggestDomains('a@h', 'en')).toEqual(['hotmail.com', 'hanmail.net'])
    expect(suggestDomains('a@m', 'ko')).toEqual(['msn.com', 'me.com', 'mac.com'])
    expect(suggestDomains('a@NA', 'ko')).toEqual(['naver.com', 'nate.com'])
  })

  it('다 적었거나 @ 가 둘이거나 띄어 쓰면 숨는다', () => {
    expect(suggestDomains('a@gmail.com', 'ko')).toEqual([])
    expect(suggestDomains('a@b@', 'ko')).toEqual([])
    expect(suggestDomains('a b@', 'ko')).toEqual([])
  })

  it('고른 주소로 @ 뒤를 채운다', () => {
    expect(completeDomain('hello@na', 'naver.com')).toBe('hello@naver.com')
  })
})
