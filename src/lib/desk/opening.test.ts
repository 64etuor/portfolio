// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { markWelcomed, WELCOMED_KEY } from './entry'
import { OPENING_BOOT_SCRIPT, OPENING_BUCKETS, attachOpeningSteam, isOpeningCapture, openingBase, openingBucket, openingFile, openingZoom } from './opening'

type HappyWindow = Window & { happyDOM: { setURL(url: string): void } }
const setURL = (url: string) => (window as unknown as HappyWindow).happyDOM.setURL(url)

// page.tsx 가 <script>{OPENING_BOOT_SCRIPT}</script> 로 싣는 그대로 — 전역 스코프에서 돈다(모듈 값은 하나도 안 보인다)
const runBoot = () => new Function(OPENING_BOOT_SCRIPT)()
// try{…}catch(e){} 껍질을 벗긴 본문 — 닫히지 않은 함수(모듈 값 참조)면 ReferenceError 가 그대로 터진다
const runBootUnguarded = () => {
  expect(OPENING_BOOT_SCRIPT.startsWith('try{')).toBe(true)
  expect(OPENING_BOOT_SCRIPT.endsWith('}catch(e){}')).toBe(true)
  new Function(OPENING_BOOT_SCRIPT.slice('try{'.length, -'}catch(e){}'.length))()
}

const setViewport = (w: number, h: number) => {
  Object.defineProperty(window, 'innerWidth', { value: w, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: h, configurable: true })
  Object.defineProperty(document.documentElement, 'clientWidth', { value: w, configurable: true })
  Object.defineProperty(document.documentElement, 'clientHeight', { value: h, configurable: true })
}

const stubReducedMotion = (reduce: boolean) =>
  vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({ matches: reduce && q.includes('reduce'), media: q }) as unknown as MediaQueryList)

const stubVideoSupport = (types: { mov?: boolean; webm?: boolean }) => {
  vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockImplementation((t: string) => {
    if (t.startsWith('video/quicktime')) return types.mov ? 'probably' : ''
    if (t.startsWith('video/webm')) return types.webm ? 'probably' : ''
    return ''
  })
  return vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve())
}

const preloads = () => [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="preload"]')].map((l) => l.getAttribute('href'))
const html = () => document.documentElement

beforeEach(() => {
  setURL('http://localhost:3000/')
  sessionStorage.clear()
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  delete html().dataset.deskEntry
  delete html().dataset.theme
  delete (window as unknown as { __deskBoot?: number }).__deskBoot
  setViewport(1600, 1000)
  stubReducedMotion(false)
})

afterEach(() => {
  // 부트가 남긴 MutationObserver 를 끊는다 — 안 끊으면 다음 테스트의 <video> 에 앞 테스트의 관찰자가 김을 건다
  document.dispatchEvent(new Event('DOMContentLoaded'))
  sessionStorage.clear()
})

const tick = () => new Promise((r) => setTimeout(r, 0))

describe('OPENING_BOOT_SCRIPT (serialized boot, as page.tsx injects it)', () => {
  it('is self-contained: runs in global scope without closing over module values', () => {
    expect(runBootUnguarded).not.toThrow()
    // 실제로 끝까지 돌았다 — 첫 방문이면 그림을 미리 받는다
    expect(preloads()).toHaveLength(3)
  })

  it('marks the hard load for the fill timer', () => {
    runBoot()
    expect((window as unknown as { __deskBoot?: number }).__deskBoot).toBe(1)
  })

  it('first visit in a tab: no revisit mark, preloads the opening images for this bucket and theme', () => {
    runBootUnguarded()
    expect(html().dataset.deskEntry).toBeUndefined()
    expect(preloads()).toEqual([openingFile('light', 'wide', 'plate'), openingFile('light', 'wide', 'lip'), openingFile('light', 'wide', 'liquid')])
    for (const l of document.head.querySelectorAll('link[rel="preload"]')) {
      expect(l.getAttribute('as')).toBe('image')
      expect(l.getAttribute('fetchpriority')).toBe('high')
    }
  })

  it('already welcomed in this tab (refresh): marks html[data-desk-entry=revisit] and fetches nothing', () => {
    sessionStorage.setItem(WELCOMED_KEY, '1')
    runBootUnguarded()
    expect(html().dataset.deskEntry).toBe('revisit')
    expect(preloads()).toEqual([])
  })

  it('reads the same storage key entry.ts writes (markWelcomed -> revisit)', () => {
    markWelcomed()
    runBootUnguarded()
    expect(html().getAttribute('data-desk-entry')).toBe('revisit')
  })

  it('welcomed but ?opening-capture: still draws the opening (capture script needs it)', () => {
    sessionStorage.setItem(WELCOMED_KEY, '1')
    setURL('http://localhost:3000/?opening-capture')
    runBootUnguarded()
    expect(html().dataset.deskEntry).toBeUndefined()
    expect(preloads()).toHaveLength(3)
  })

  it('blocked storage counts as a first visit and does not break the boot', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    expect(runBootUnguarded).not.toThrow()
    expect(html().dataset.deskEntry).toBeUndefined()
    expect(preloads()).toHaveLength(3)
  })

  it.each([
    [1920, 1080, 'dark', 'hd'],
    [430, 932, 'dark', 'tall'],
    [1600, 1000, undefined, 'wide'],
  ] as const)('picks %ix%i theme=%s -> %s, matching openingBase', (w, h, theme, bucket) => {
    setViewport(w, h)
    if (theme) html().dataset.theme = theme
    runBootUnguarded()
    const base = openingBase(theme ?? 'light', bucket)
    expect(preloads()).toEqual([openingFile(theme ?? 'light', bucket, 'plate'), base + 'lip.webp', base + 'liquid.webp'])
  })

  it('attaches steam to an already-parsed <video> of its bucket', () => {
    const play = stubVideoSupport({ webm: true })
    document.body.innerHTML = '<video data-steam="tall"></video><video data-steam="wide"></video>'
    runBootUnguarded()
    const wide = document.querySelector<HTMLVideoElement>('video[data-steam="wide"]')!
    const tall = document.querySelector<HTMLVideoElement>('video[data-steam="tall"]')!
    expect(wide.getAttribute('src')).toBe(openingFile('light', 'wide', 'steam.webm'))
    expect(wide.muted).toBe(true)
    expect(tall.getAttribute('src')).toBeNull()
    expect(play).toHaveBeenCalledTimes(1)
  })

  it('attaches steam to a <video> that is parsed after the script (MutationObserver)', async () => {
    stubVideoSupport({ mov: true, webm: true })
    runBootUnguarded()
    const v = document.createElement('video')
    v.dataset.steam = 'wide'
    document.body.appendChild(v)
    await tick()
    expect(v.getAttribute('src')).toBe(openingFile('light', 'wide', 'steam.mov'))
  })

  it('stops watching once the document is parsed (DOMContentLoaded)', async () => {
    const play = stubVideoSupport({ webm: true })
    runBootUnguarded()
    document.dispatchEvent(new Event('DOMContentLoaded'))
    const v = document.createElement('video')
    v.dataset.steam = 'wide'
    document.body.appendChild(v)
    await tick()
    expect(v.getAttribute('src')).toBeNull()
    expect(play).not.toHaveBeenCalled()
  })

  it('reduced motion: preloads images but never starts steam', async () => {
    stubReducedMotion(true)
    const play = stubVideoSupport({ webm: true })
    document.body.innerHTML = '<video data-steam="wide"></video>'
    runBootUnguarded()
    await tick()
    expect(preloads()).toHaveLength(3)
    expect(document.querySelector('video')!.getAttribute('src')).toBeNull()
    expect(play).not.toHaveBeenCalled()
  })

  it('revisit: does not start steam even if the video is there', async () => {
    sessionStorage.setItem(WELCOMED_KEY, '1')
    const play = stubVideoSupport({ webm: true })
    document.body.innerHTML = '<video data-steam="wide"></video>'
    runBootUnguarded()
    await tick()
    expect(document.querySelector('video')!.getAttribute('src')).toBeNull()
    expect(play).not.toHaveBeenCalled()
  })
})

describe('isOpeningCapture', () => {
  it.each(['http://localhost:3000/?opening-capture', 'http://127.0.0.1:3000/?a=1&opening-capture=1', 'http://[::1]:3000/?opening-capture'])('true on local %s', (url) => {
    setURL(url)
    expect(isOpeningCapture()).toBe(true)
  })

  it('false without the query flag', () => {
    setURL('http://localhost:3000/?other=1')
    expect(isOpeningCapture()).toBe(false)
  })

  it.each(['https://example.com/?opening-capture', 'http://localhost.evil.com/?opening-capture', 'http://mylocalhost/?opening-capture'])(
    'false for visitors on a public host: %s',
    (url) => {
      setURL(url)
      expect(isOpeningCapture()).toBe(false)
    },
  )
})

describe('openingBucket / openingZoom', () => {
  it('portrait and square are tall; landscape splits at 1.7', () => {
    expect(openingBucket(430, 932)).toBe('tall')
    expect(openingBucket(1000, 1000)).toBe('tall')
    expect(openingBucket(1600, 1000)).toBe('wide')
    expect(openingBucket(1699, 1000)).toBe('wide')
    expect(openingBucket(1700, 1000)).toBe('hd')
    expect(openingBucket(1920, 1080)).toBe('hd')
  })

  it('every bucket reference size maps to its own bucket with zoom 1', () => {
    for (const [k, b] of Object.entries(OPENING_BUCKETS)) {
      expect(openingBucket(b.w, b.h)).toBe(k)
      expect(openingZoom(b.w, b.h)).toBeCloseTo(1)
    }
  })

  it('zooms in (cover) only for screens wider than the bucket ratio, never out', () => {
    expect(openingZoom(3440, 1440)).toBeCloseTo(3440 / 1440 / (1920 / 1080))
    expect(openingZoom(1200, 1000)).toBe(1)
    expect(openingZoom(375, 844)).toBe(1)
    expect(openingZoom(900, 932)).toBeCloseTo(900 / 932 / (430 / 932))
  })
})

describe('openingFile', () => {
  it('images get .webp, steam videos keep their own extension', () => {
    expect(openingFile('dark', 'hd', 'plate')).toMatch(/^\/room\/opening\/dark\.hd\.plate\.webp\?v=[a-f0-9]{10}$/)
    expect(openingFile('light', 'tall', 'steam.webm')).toBe('/room/opening/light.tall.steam.webm')
    expect(openingFile('light', 'tall', 'steam.mov')).toBe('/room/opening/light.tall.steam.mov')
  })
})

describe('attachOpeningSteam', () => {
  it('prefers HEVC alpha (.mov) when Safari can play it', () => {
    stubVideoSupport({ mov: true, webm: true })
    const v = document.createElement('video')
    attachOpeningSteam(v, '/b.')
    expect(v.getAttribute('src')).toBe('/b.steam.mov')
  })

  it('skips entirely when neither codec plays (cup without steam)', () => {
    const play = stubVideoSupport({})
    const v = document.createElement('video')
    attachOpeningSteam(v, '/b.')
    expect(v.getAttribute('src')).toBeNull()
    expect(v.dataset.src).toBeUndefined()
    expect(play).not.toHaveBeenCalled()
  })

  it('attaches once (boot script and Workspace may both call it) and flags data-on when playing', () => {
    const play = stubVideoSupport({ webm: true })
    const v = document.createElement('video')
    attachOpeningSteam(v, '/a.')
    attachOpeningSteam(v, '/b.')
    expect(v.getAttribute('src')).toBe('/a.steam.webm')
    expect(play).toHaveBeenCalledTimes(1)
    v.dispatchEvent(new Event('playing'))
    expect(v.dataset.on).toBe('1')
  })

  it('swallows autoplay rejection', async () => {
    stubVideoSupport({ webm: true }).mockImplementation(() => Promise.reject(new DOMException('no', 'NotAllowedError')))
    const v = document.createElement('video')
    expect(() => attachOpeningSteam(v, '/a.')).not.toThrow()
    await Promise.resolve()
  })
})
