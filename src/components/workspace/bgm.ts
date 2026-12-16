// 창 하나에 턴테이블 하나. 곡별 이득 → 바늘(표면음도 여기서 합류) → 자리(필름 · 컴퓨터 앞) → 음소거 → 출력.
// 누를 때만 오디오를 깨우고 한 곡을 받는다. 날씨가 바뀌면 다음 곡이 준비될 때까지 이전 곡을 계속 튼다.
import type { Weather } from './weather'

// 원곡 길이(초). MP3 디코더가 남긴 인코더 여백은 루프에서 제외한다.
const DURATION = { clear: 64, cloudy: 84, fog: 96, rain: 96, snow: 90, storm: 72 }
type Track = keyof typeof DURATION
const FALLBACK = 'cloudy'
// 한 파일의 앞부분은 바늘 착지, 이후 25.2초만 반복한다.
const RUN_IN = 2.25
const VINYL_LENGTH = RUN_IN + 25.2
const VOLUME = 0.32
const CROSSFADE = 3
const FADE_OUT = 0.45
const STOP_AFTER_MS = FADE_OUT * 7.6 * 1000 // 약 −66 dB

export function weatherTrack(w: Weather): Track {
  if (w.storm) return 'storm'
  if (w.snow > 0) return 'snow'
  if (w.rain > 0) return 'rain'
  if (w.fog >= 0.5) return 'fog'
  return w.cloud >= 0.65 ? 'cloudy' : 'clear'
}

export interface Bgm {
  prime(): void
  drop(): void
  lift(): void
  setWeather(w: Weather): void
  setLevel(by: 'zone' | 'route', k: number): void
  readonly muted: boolean
  toggleMute(): void
  readonly playing: boolean
  subscribe(f: () => void): () => void
}

let shared: Bgm | null = null
export function getBgm(): Bgm {
  return (shared ??= createBgm())
}

function leadIn(b: AudioBuffer, duration: number) {
  const extra = b.length - Math.round(duration * b.sampleRate)
  if (extra <= 0) return 0
  const left = b.getChannelData(0)
  const right = b.numberOfChannels > 1 ? b.getChannelData(1) : left
  let i = 0
  while (i < extra && Math.abs(left[i]) < 2e-4 && Math.abs(right[i]) < 2e-4) i++
  return i / b.sampleRate
}

const MUTE_KEY = 'pf-bgm-muted'

function audioGraph(ac: AudioContext, volume: number, muted: boolean) {
  const output = ac.createGain()
  output.gain.value = muted ? 0 : 1
  output.connect(ac.destination)
  const level = ac.createGain()
  level.gain.value = volume
  level.connect(output)
  const needle = ac.createGain()
  needle.gain.value = 0
  needle.connect(level)
  return { ac, needle, level, output }
}

async function decode(ac: AudioContext, name: Track | 'vinyl', signal?: AbortSignal) {
  const response = await fetch(`/audio/bgm-${name}.mp3`, { signal })
  if (!response.ok) throw new Error(`bgm ${response.status}`)
  return ac.decodeAudioData(await response.arrayBuffer())
}

function createBgm(): Bgm {
  let graph: ReturnType<typeof audioGraph> | null = null
  let wanted: Track = FALLBACK
  let request: AbortController | null = null
  let ready: { track: Track; buffer: AudioBuffer } | null = null
  let active: { track: Track; source: AudioBufferSourceNode; gain: GainNode } | null = null
  let surface: AudioBufferSourceNode | null = null
  // undefined는 녹음 로딩 중, null은 실패(음악만 재생).
  let vinyl: AudioBuffer | null | undefined
  let musicAt = 0
  let stopTimer = 0
  let down = false
  let muted = false
  try {
    muted = window.sessionStorage.getItem(MUTE_KEY) === '1'
  } catch {
    // 저장소를 쓸 수 없어도 페이지 이동 간에는 같은 플레이어를 쓴다.
  }
  const levels = { zone: 1, route: 1 }
  const listeners = new Set<() => void>()
  function notify() {
    for (const f of listeners) f()
  }
  function setDown(value: boolean) {
    down = value
    notify()
  }

  function playReady() {
    if (!down || !graph || vinyl === undefined) return
    const { ac, needle } = graph
    if (!surface && vinyl) {
      surface = ac.createBufferSource()
      surface.buffer = vinyl
      surface.loop = true
      const offset = leadIn(vinyl, VINYL_LENGTH)
      surface.loopStart = offset + RUN_IN
      surface.loopEnd = offset + VINYL_LENGTH
      surface.connect(needle)
      const t = ac.currentTime
      surface.start(t, offset)
      musicAt = t + RUN_IN
    }
    if (!ready || active?.track === ready.track) return
    const { track, buffer } = ready
    const start = Math.max(ac.currentTime, musicAt)
    const source = ac.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopStart = leadIn(buffer, DURATION[track])
    source.loopEnd = source.loopStart + DURATION[track]
    const gain = ac.createGain()
    source.connect(gain).connect(needle)
    source.onended = () => gain.disconnect()
    gain.gain.value = 0
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(1, start + (active ? CROSSFADE : 1.2))
    if (active) {
      const old = active.gain.gain
      const value = old.value
      old.cancelScheduledValues(ac.currentTime)
      old.setValueAtTime(value, ac.currentTime)
      old.linearRampToValueAtTime(0, start + CROSSFADE)
      active.source.stop(start + CROSSFADE)
    }
    source.start(start, source.loopStart)
    active = { track, source, gain }
  }

  async function load(track: Track) {
    if (!graph || request) return
    if (ready) return playReady()
    const controller = (request = new AbortController())
    try {
      const buffer = await decode(graph.ac, track, controller.signal)
      // decodeAudioData는 취소할 수 없어 도중에 날씨가 바뀌었으면 결과를 버린다.
      if (controller.signal.aborted) return
      request = null
      ready = { track, buffer }
      playReady()
    } catch {
      if (controller.signal.aborted) return
      request = null
      // 전환 실패 시 재생 중인 곡은 유지한다. 첫 재생이라면 흐린 날 곡으로 한 번 더 시도한다.
      if (!active && track !== FALLBACK) void load(FALLBACK)
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!graph) return
    if (document.hidden) void graph.ac.suspend()
    else if (down) void graph.ac.resume()
  })

  return {
    prime() {
      if (!graph) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Ctor) return
        graph = audioGraph(new Ctor(), levels.zone * levels.route, muted)
        // 팔이 움직일 때 표면음과 곡을 함께 받는다. 날씨가 바뀌어도 표면음은 취소하지 않는다.
        void decode(graph.ac, 'vinyl')
          .catch(() => null)
          .then((buffer) => {
            vinyl = buffer
            playReady()
          })
      }
      if (graph.ac.state === 'suspended') void graph.ac.resume()
      void load(wanted)
    },
    drop() {
      if (down || !graph) return
      setDown(true)
      window.clearTimeout(stopTimer)
      const { ac, needle } = graph
      if (ac.state === 'suspended' && !document.hidden) void ac.resume()
      const t = ac.currentTime
      needle.gain.cancelScheduledValues(t)
      if (surface || active) needle.gain.setTargetAtTime(VOLUME, t, 0.2)
      else needle.gain.setValueAtTime(VOLUME, t)
      playReady()
      void load(wanted)
    },
    lift() {
      if (!down || !graph) return
      setDown(false)
      const { ac, needle } = graph
      needle.gain.setTargetAtTime(0, ac.currentTime, FADE_OUT)
      stopTimer = window.setTimeout(() => {
        active?.source.stop()
        surface?.stop()
        active = surface = null
      }, STOP_AFTER_MS)
    },
    setWeather(w) {
      const track = weatherTrack(w)
      if (track === wanted) return
      wanted = track
      ready = null
      request?.abort()
      request = null
      if (down) void load(track)
    },
    setLevel(by, k) {
      if (levels[by] === k) return
      levels[by] = k
      if (graph) graph.level.gain.setTargetAtTime(levels.zone * levels.route, graph.ac.currentTime, 0.35)
    },
    get muted() {
      return muted
    },
    toggleMute() {
      muted = !muted
      if (graph) {
        const { ac, output } = graph
        const t = ac.currentTime
        const value = output.gain.value
        output.gain.cancelScheduledValues(t)
        output.gain.setValueAtTime(value, t)
        output.gain.linearRampToValueAtTime(muted ? 0 : 1, t + 0.025)
      }
      try {
        window.sessionStorage.setItem(MUTE_KEY, muted ? '1' : '0')
      } catch {
        // 저장 불가 시 현재 탭의 메모리 상태만 유지한다.
      }
      notify()
    },
    get playing() {
      return down
    },
    subscribe(f) {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
  }
}
