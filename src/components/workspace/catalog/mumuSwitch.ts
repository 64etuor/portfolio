import type { MumuKey } from './mumuKeys'

export function createSwitchSound() {
  const abort = new AbortController()
  function load(name: string) {
    return fetch('/audio/sfx/' + name + '.wav', { signal: abort.signal })
      .then((response) => (response.ok ? response.arrayBuffer() : null))
      .catch(() => null)
  }
  function pair(name: string) {
    const files = [load(name + '-down'), load(name + '-up')]
    let decoded: Promise<AudioBuffer[] | null> | undefined
    return (context: AudioContext) => {
      decoded ??= Promise.all(
        files.map(async (file) => {
          const bytes = await file
          if (!bytes) throw new Error('Missing switch recording')
          return context.decodeAudioData(bytes)
        }),
      ).catch(() => null)
      return decoded
    }
  }
  const blue = pair('mx-blue')
  const deck = pair('deck')
  let context: AudioContext | undefined
  async function play(key: MumuKey) {
    if (!window.AudioContext || abort.signal.aborted) return
    try {
      context ??= new AudioContext({ latencyHint: 'interactive' })
      const ac = context
      const sample = key === 'chatgpt' || key === 'keyboard' ? blue : deck
      const [buffers] = await Promise.all([sample(ac), ac.state === 'suspended' ? ac.resume() : undefined])
      if (!buffers || abort.signal.aborted) return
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
    dispose() {
      abort.abort()
      void context?.close().catch(() => {})
    },
  }
}
