import { existsSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { weatherTrack } from './bgm'
import { fromRaw, weatherOverride } from './weather'

describe('서울 날씨와 턴테이블', () => {
  it.each(['clear', 'cloudy', 'fog', 'rain', 'snow', 'storm'])('%s에 맞는 음원이 있다', (preset) => {
    const track = weatherTrack(weatherOverride('?weather=' + preset)!)
    expect(track).toBe(preset)
    expect(existsSync(`public/audio/bgm-${track}.mp3`)).toBe(true)
  })

  it('흐린 날의 이슬비와 눈보라는 구름과 안개보다 우선한다', () => {
    const track = (code: number) => weatherTrack(fromRaw({ code, cloud: 100, temp: 0 }))
    expect(track(51)).toBe('rain')
    expect(track(86)).toBe('snow')
    expect(track(95)).toBe('storm')
  })

  it('바늘과 표면음 녹음이 배포 대상에 있다', () => {
    expect(existsSync('public/audio/bgm-vinyl.mp3')).toBe(true)
  })
})

describe('바늘과 음원 수명', () => {
  afterEach(() => vi.useRealTimers())

  it('누른 뒤에만 받고, 날씨가 바뀌어도 도입음은 한 번만 울린다', async () => {
    vi.useFakeTimers()
    const sources: { loopStart: number; loopEnd: number; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = []
    const gain = () => ({
      connect: vi.fn(),
      disconnect: vi.fn(),
      gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn() },
    })
    const gains = vi.fn(gain)
    class Context {
      currentTime = 0
      sampleRate = 44100
      createGain = gains
      createBufferSource() {
        const source = { loopStart: 0, loopEnd: 0, connect: (node: unknown) => node, start: vi.fn(), stop: vi.fn() }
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
    const notify = vi.fn()
    const unsubscribe = player.subscribe(notify)
    player.toggleMute()
    expect(player.muted).toBe(true)
    expect(notify).toHaveBeenCalledOnce()
    expect(fetchTrack).not.toHaveBeenCalled()
    player.prime()
    const output = gains.mock.results[0].value.gain
    expect(output).toHaveProperty('value', 0)
    await vi.advanceTimersByTimeAsync(0)
    expect(sources).toHaveLength(0)
    player.drop()
    expect(sources).toHaveLength(2)
    expect(sources[0].start).toHaveBeenCalledWith(0, 0)
    expect(sources[0].loopStart).toBe(2.25)
    expect(sources[0].loopEnd).toBeCloseTo(27.45)
    expect(sources[1].start).toHaveBeenCalledWith(2.25, 0)
    player.setLevel('route', 0)
    player.toggleMute()
    expect(output.linearRampToValueAtTime).toHaveBeenLastCalledWith(1, 0.025)
    player.toggleMute()
    expect(output.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 0.025)
    player.setLevel('route', 1)
    expect(player.playing).toBe(true)
    expect(sources).toHaveLength(2)
    expect(sources.every((s) => s.start.mock.calls.length === 1 && !s.stop.mock.calls.length)).toBe(true)
    player.setWeather(weatherOverride('?weather=rain')!)
    player.setWeather(weatherOverride('?weather=storm')!)
    await vi.advanceTimersByTimeAsync(0)
    expect(sources).toHaveLength(3)
    expect(sources[1].stop).toHaveBeenCalledOnce()
    expect(sources[0].stop).not.toHaveBeenCalled()
    player.lift()
    player.drop()
    await vi.advanceTimersByTimeAsync(4000)
    expect(sources).toHaveLength(3)
    expect(sources[2].stop).not.toHaveBeenCalled()
    expect(player.muted).toBe(true)
    player.toggleMute()
    unsubscribe()
    player.lift()
    await vi.advanceTimersByTimeAsync(4000)
    expect(sources[0].stop).toHaveBeenCalledOnce()
    expect(sources[2].stop).toHaveBeenCalledOnce()
  })
})
