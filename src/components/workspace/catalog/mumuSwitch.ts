import type { MumuKey } from './mumuKeys'

export const switches = [
  { id: 'mx-blue', ko: '체리 MX 청축', en: 'Cherry MX Blue' },
  { id: 'mx-brown', ko: '체리 MX 갈축', en: 'Cherry MX Brown' },
  { id: 'mx-red', ko: '체리 MX 적축', en: 'Cherry MX Red' },
  { id: 'mx-black', ko: '체리 MX 흑축', en: 'Cherry MX Black' },
  { id: 'gateron-red', ko: '게이트론 적축', en: 'Gateron Red' },
  { id: 'topre', ko: '토프레 45g', en: 'Topre 45g' },
  { id: 'salt-style', ko: '바다소금 스타일', en: 'Sea Salt style' },
] as const
export type SwitchId = (typeof switches)[number]['id']
export function createSwitchSound() {
  const abort = new AbortController()
  let selected: SwitchId = switches[0].id
  let context: AudioContext | undefined
  let revision = 0
  type Sample = SwitchId | 'deck'
  const cache = new Map<Sample, Promise<AudioBuffer[]>>()

  function pair(ac: AudioContext, name: Sample) {
    const cached = cache.get(name)
    if (cached) return cached
    const buffers = Promise.all(
      ['down', 'up'].map(async (side) => {
        const response = await fetch('/audio/sfx/' + name + '-' + side + '.wav', { signal: abort.signal })
        if (!response.ok) throw new Error('Missing switch recording')
        return ac.decodeAudioData(await response.arrayBuffer())
      }),
    ).catch((error) => {
      cache.delete(name)
      throw error
    })
    cache.set(name, buffers)
    return buffers
  }

  async function play(key: MumuKey) {
    if (!window.AudioContext || abort.signal.aborted) return
    const sample = key === 'assistant' || key === 'keyboard' ? selected : 'deck'
    const request = revision
    try {
      const ac = (context ??= new AudioContext({ latencyHint: 'interactive' }))
      const [buffers] = await Promise.all([pair(ac, sample), ac.state === 'suspended' ? ac.resume() : undefined])
      if (abort.signal.aborted || (sample !== 'deck' && request !== revision)) return
      const start = ac.currentTime
      for (const [i, buffer] of buffers.entries()) {
        const source = ac.createBufferSource()
        source.buffer = buffer
        source.connect(ac.destination)
        source.start(start + i * 0.1)
      }
    } catch {
      // 오디오를 차단한 환경에서도 키와 화면은 동작한다.
    }
  }
  return {
    play,
    choose(id: SwitchId, preview = false) {
      if (selected !== id || preview) revision++
      selected = id
      if (preview) void play('assistant')
    },
    dispose() {
      abort.abort()
      cache.clear()
      void context?.close().catch(() => {})
    },
  }
}
