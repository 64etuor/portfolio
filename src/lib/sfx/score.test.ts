import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FILM_TOTAL_MS } from '@/components/film/schedule'
import { FILM_SCORE } from './score'

const ROOT = join(__dirname, '../../..')
const publicPath = (src: string) => join(ROOT, 'public', src)

// MPEG-1 Layer III 프레임 헤더에서 비트레이트/샘플레이트를 읽어 CBR 파일 길이(s)를 추정한다.
const MPEG1_L3_KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
const MPEG1_RATES = [44100, 48000, 32000]
function cbrMp3Duration(buf: Buffer): { seconds: number; kbps: number; sampleRate: number } {
  let off = 0
  if (buf.subarray(0, 3).toString('latin1') === 'ID3') {
    off = 10 + (((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f))
  }
  while (off < buf.length - 4 && !(buf[off] === 0xff && (buf[off + 1] & 0xe0) === 0xe0)) off++
  const b1 = buf[off + 1]
  const b2 = buf[off + 2]
  expect((b1 >> 3) & 0x3, 'MPEG version 1').toBe(0x3)
  expect((b1 >> 1) & 0x3, 'Layer III').toBe(0x1)
  const kbps = MPEG1_L3_KBPS[b2 >> 4]
  const sampleRate = MPEG1_RATES[(b2 >> 2) & 0x3]
  return { seconds: ((buf.length - off) * 8) / (kbps * 1000), kbps, sampleRate }
}

describe('FILM_SCORE', () => {
  it('lasts exactly as long as the film, so file position === filmT end to end', () => {
    expect(FILM_TOTAL_MS).toBeGreaterThan(0)
    expect(FILM_SCORE.duration).toBe(FILM_TOTAL_MS / 1000)
  })

  it('is served same-origin from /public (MediaElementSource needs same-origin)', () => {
    expect(FILM_SCORE.src).toMatch(/^\/[^/]/) // root-relative, not protocol-relative or absolute URL
    expect(FILM_SCORE.src).not.toMatch(/^[a-z]+:|^\/\//i)
    expect(FILM_SCORE.src).toMatch(/\.mp3$/)
    expect(existsSync(publicPath(FILM_SCORE.src))).toBe(true)
  })

  it('points at an audio file whose encoded length matches the declared duration', () => {
    const file = publicPath(FILM_SCORE.src)
    expect(statSync(file).size).toBeGreaterThan(0)
    const { seconds, kbps, sampleRate } = cbrMp3Duration(readFileSync(file))
    expect(kbps).toBeGreaterThan(0)
    expect(sampleRate).toBe(44100)
    // 프레임 경계 오차 정도만 허용 — 재편집 후 파일만 바꾸고 duration 을 안 고치면 잡힌다
    expect(Math.abs(seconds - FILM_SCORE.duration)).toBeLessThan(0.25)
  })

  it('has a usable, non-boosting bus level', () => {
    expect(Number.isFinite(FILM_SCORE.level)).toBe(true)
    expect(FILM_SCORE.level).toBeGreaterThan(0)
    // 파일 피크가 −2 dBFS 이므로 1 을 넘기면 마스터 앞에서 클리핑 여유가 사라진다
    expect(FILM_SCORE.level).toBeLessThanOrEqual(1)
  })

  describe('tune', () => {
    // E natural minor pitch classes: E F# G A B C D
    const E_MINOR = new Set([4, 6, 7, 9, 11, 0, 2])
    const pc = (semis: number) => (((semis % 12) + 12) % 12) as number

    it('is the smallest whole-semitone shift (resampling further only smears the sprite timbre)', () => {
      expect(Number.isInteger(FILM_SCORE.tune)).toBe(true)
      // playbackRate 로 피치를 옮기므로 같은 음이름이면 ±6 반음 안의 최소 이동이어야 한다 (−8 ≡ +4 는 거부)
      expect(Math.abs(FILM_SCORE.tune)).toBeLessThanOrEqual(6)
    })

    it('shifts the sprite tonic C onto the score tonic E', () => {
      expect(pc(0 + FILM_SCORE.tune)).toBe(4)
    })

    it('keeps both sprite tones (C and G) inside the E minor scale', () => {
      for (const note of [0, 7]) expect(E_MINOR.has(pc(note + FILM_SCORE.tune))).toBe(true)
    })
  })

  it('is listed in the audio licenses file', () => {
    const licenses = readFileSync(join(ROOT, 'public/audio/LICENSES.md'), 'utf8')
    const name = FILM_SCORE.src.split('/').pop()!
    expect(licenses).toContain(name)
  })
})
