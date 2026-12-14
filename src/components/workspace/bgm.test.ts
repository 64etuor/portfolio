import { existsSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { weatherTrack } from './bgm'
import { RUN_IN, vinylSamples } from './vinyl'
import { fromRaw, weatherOverride } from './weather'

describe('서울 날씨와 턴테이블', () => {
  it.each(['clear', 'cloudy', 'fog', 'rain', 'snow', 'storm'])('%s에 맞는 음원이 있다', (preset) => {
    const track = weatherTrack(weatherOverride('?weather=' + preset)!)
    expect(track).toBe(preset === 'cloudy' ? 'chill-lofi' : preset)
    expect(existsSync(`public/audio/bgm-${track}.mp3`)).toBe(true)
  })

  it('흐린 날의 이슬비와 눈보라는 구름과 안개보다 우선한다', () => {
    const track = (code: number) => weatherTrack(fromRaw({ code, cloud: 100, temp: 0 }))
    expect(track(51)).toBe('rain')
    expect(track(86)).toBe('snow')
    expect(track(95)).toBe('storm')
  })

  it.each([44100, 48000])('%i Hz에서 바늘 충격 뒤로 빈 홈과 지속적인 표면음이 남는다', (rate) => {
    const intro = vinylSamples(rate, true)
    const surface = vinylSamples(rate, false)
    const rms = (data: Float32Array) => Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length)
    expect(intro.length).toBe(Math.round(rate * RUN_IN))
    expect(rms(intro.slice(0, rate * 0.06))).toBeGreaterThan(rms(intro.slice(rate * 0.1)) * 2)
    expect(rms(intro.slice(rate * 0.1))).toBeGreaterThan(rms(surface))
    expect(rms(surface)).toBeGreaterThan(0.003)
    expect(surface.every((x) => Math.abs(x) < 1)).toBe(true)
  })
})

describe('바늘과 음원 수명', () => {
  afterEach(() => vi.useRealTimers())

  it('누른 뒤에만 받고, 날씨가 바뀌어도 도입음은 한 번만 울린다', async () => {
    vi.useFakeTimers()
    const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = []
    const gain = () => ({
      connect: vi.fn(),
      disconnect: vi.fn(),
      gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn() },
    })
    class Context {
      currentTime = 0
      sampleRate = 44100
      createGain = gain
      createBuffer = () => ({ copyToChannel: vi.fn() })
      createBufferSource() {
        const source = { connect: (node: unknown) => node, start: vi.fn(), stop: vi.fn() }
        sources.push(source)
        return source
      }
      decodeAudioData = async () => ({ sampleRate: 44100, length: 1 })
    }
    vi.stubGlobal('window', { AudioContext: Context, clearTimeout, setTimeout })
    vi.stubGlobal('document', { addEventListener: vi.fn() })
    const fetchTrack = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) }))
    vi.stubGlobal('fetch', fetchTrack)
    const { getBgm } = await import('./bgm')
    const player = getBgm()
    player.setWeather(weatherOverride('?weather=snow')!)
    expect(fetchTrack).not.toHaveBeenCalled()
    player.prime()
    await vi.advanceTimersByTimeAsync(0)
    expect(sources).toHaveLength(0)
    player.drop()
    expect(sources).toHaveLength(3)
    expect(sources[0].start).toHaveBeenCalledWith(0)
    expect(sources[2].start).toHaveBeenCalledWith(RUN_IN, 0)
    player.setWeather(weatherOverride('?weather=rain')!)
    player.setWeather(weatherOverride('?weather=storm')!)
    await vi.advanceTimersByTimeAsync(0)
    expect(sources).toHaveLength(4)
    expect(sources[2].stop).toHaveBeenCalledOnce()
    expect(sources[1].stop).not.toHaveBeenCalled()
    player.lift()
    player.drop()
    await vi.advanceTimersByTimeAsync(4000)
    expect(sources).toHaveLength(4)
    expect(sources[3].stop).not.toHaveBeenCalled()
    player.lift()
    await vi.advanceTimersByTimeAsync(4000)
    expect(sources[1].stop).toHaveBeenCalledOnce()
    expect(sources[3].stop).toHaveBeenCalledOnce()
  })
})
