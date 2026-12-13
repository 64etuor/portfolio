// 책장 위 턴테이블의 음악 — Web Audio 로 이음매 없이 되풀이한다(<audio loop> 는 되감는 자리에서 끊긴다).
//
// 곡: "Chill lofi inspired" — omfgdude, 이음매 없는 루프 편집 qubodup (둘 다 CC0, OpenGameArt).
// 출처 · 라이선스는 public/audio/LICENSES.md.
//
//   음악(AudioBufferSource, loop) ─┐
//   바늘 잡음(지글거림, loop) ──────┴→ 바늘 이득 → 디머 이득 → 자리 이득(필름 앞에선 0) → 출력
//
// 켜고 끌 때는 조명 디머처럼 서서히 — 바늘 · 디머 두 이득이 같은 시간 상수로 함께 움직여, 곱이 (1 − e^(−t/τ))² 로
// 오른다(처음이 부드럽게 열리고 3초 남짓에 다 찬다). 끌 때는 곱이 e^(−2t/τ) 로 잦아들고, 다 잦아든 뒤에 멈춘다.
// 잦아드는 사이 다시 바늘을 올리면 멈추지 않고 그 자리에서 다시 차오른다(처음부터 다시 틀지 않는다).
//
// AudioContext 는 처음 누를 때(사용자 동작 안에서) 만든다. 파일도 그때 받는다(1.5MB — 첫 화면엔 싣지 않는다).
//
// 창 하나에 하나(getBgm) — 작업실(엔진)이 사라져도 남아 다른 페이지에서도 계속 흐른다. 필름(/film — 제 음악이 있다)에선
// 소리만 내린다(route). 작업실의 컴퓨터 앞에서도 내린다(zone). 두 몫을 곱한 값이 자리 이득이다.

const SRC = '/audio/bgm-chill-lofi.mp3'
/** 원곡 루프 길이(표본 수, 44.1kHz) — MP3 앞뒤에 붙는 인코더 여백을 빼고 정확히 이만큼을 되풀이한다 */
const LOOP_SAMPLES = 4287228
const LOOP_RATE = 44100
/** 전체 음량 — 방의 배경음이니 대화 · 필름보다 한참 아래 */
const VOLUME = 0.32
/** 바늘 잡음 — 음악 아래로 아주 옅게 */
const CRACKLE = 0.055
/** 켤 때 차오르는 · 끌 때 잦아드는 시간 상수(초, 두 이득 각각) */
const FADE_IN = 0.8
const FADE_OUT = 0.9
/** 끈 뒤 멈추기까지(ms) — 곱이 e^(−2t/τ) 라 이때 −60dB 아래 */
const STOP_AFTER = FADE_OUT * 3.8 * 1000
/** 다른 자리(필름 앞)로 가며 줄이는 · 돌아오며 다시 올리는 시간 상수 */
const DUCK_TAU = 0.35

export interface Bgm {
  /** 누른 순간(사용자 동작 안)에 부른다 — 오디오를 깨우고 파일을 받기 시작한다 */
  prime(): void
  /** 바늘이 판에 닿았다 — 소리를 올린다(파일이 아직이면 다 받는 대로) */
  drop(): void
  /** 바늘을 들었다 — 바로 사그라든다 */
  lift(): void
  /** 0 = 안 들림 · 1 = 그대로 — zone(작업실의 컴퓨터 앞) · route(필름 페이지) 두 몫을 곱한다 */
  setLevel(by: 'zone' | 'route', k: number): void
  /** 바늘이 판 위에 있다(소리를 내는 중) — 작업실이 다시 서면 턴테이블을 그 상태로 세운다 */
  readonly playing: boolean
  /** playing 이 바뀌면 */
  subscribe(f: () => void): () => void
}

let shared: Bgm | null = null
/** 창 하나의 음악 — 처음 부를 때 만든다(오디오는 누를 때 깨운다) */
export function getBgm(): Bgm {
  return (shared ??= createBgm())
}

function createBgm(): Bgm {
  let ac: AudioContext | null = null
  let buf: AudioBuffer | null = null
  let loading: Promise<void> | null = null
  let needle: GainNode | null = null
  let dim: GainNode | null = null
  let level: GainNode | null = null
  /** 잦아든 뒤 멈추기 — 그 사이 다시 켜면 거둔다 */
  let stopTimer = 0
  let src: AudioBufferSourceNode | null = null
  let noise: AudioBufferSourceNode | null = null
  /** 바늘이 판 위에 있는가(소리를 내야 하는가) */
  let down = false
  const levels = { zone: 1, route: 1 }
  let levelK = 1
  const listeners = new Set<() => void>()
  const setDown = (v: boolean) => {
    if (v === down) return
    down = v
    for (const f of listeners) f()
  }

  function ensure() {
    if (ac) return ac
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ac = new Ctor()
    level = ac.createGain()
    level.gain.value = levelK
    level.connect(ac.destination)
    dim = ac.createGain()
    dim.gain.value = 0
    dim.connect(level)
    needle = ac.createGain()
    needle.gain.value = 0
    needle.connect(dim)
    return ac
  }

  function load() {
    if (loading || !ac) return
    const a = ac
    loading = fetch(SRC)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`bgm ${r.status}`))))
      .then((data) => a.decodeAudioData(data))
      .then((b) => {
        buf = b
        if (down) start()
      })
      .catch(() => {
        // 받지 못하면 조용히 — 판은 그대로 돈다
        loading = null
      })
  }

  /** 바늘 잡음 — 성긴 딸깍임(지수로 사그라드는 짧은 펄스) + 아주 옅은 쉬익, 고역만 남겨 음악을 흐리지 않게 */
  function crackle(a: AudioContext) {
    const sec = 6
    const n = a.sampleRate * sec
    const b = a.createBuffer(1, n, a.sampleRate)
    const d = b.getChannelData(0)
    let seed = 7
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < n; i++) d[i] = (rnd() * 2 - 1) * 0.012
    // 초당 ~9개의 딸깍임 — 세기는 고르지 않게(대부분 작고 가끔 또렷하게)
    const pops = Math.round(sec * 9)
    for (let k = 0; k < pops; k++) {
      const at = Math.floor(rnd() * (n - 400))
      const amp = 0.12 + Math.pow(rnd(), 4) * 0.75
      const len = 40 + Math.floor(rnd() * 160)
      const sign = rnd() > 0.5 ? 1 : -1
      for (let j = 0; j < len; j++) d[at + j] += sign * amp * Math.exp(-j / (len * 0.18)) * (j % 2 ? -0.6 : 1)
    }
    const s = a.createBufferSource()
    s.buffer = b
    s.loop = true
    const hp = a.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 1800
    const g = a.createGain()
    g.gain.value = CRACKLE
    s.connect(hp).connect(g).connect(needle!)
    return s
  }

  /** MP3 앞에 붙은 인코더 여백(무음) — 디코더가 걷어 내지 않았으면 그만큼 건너뛰고 되풀이한다 */
  function leadIn(b: AudioBuffer) {
    const want = Math.round((LOOP_SAMPLES * b.sampleRate) / LOOP_RATE)
    const extra = b.length - want
    if (extra <= 0) return 0
    const ch = b.getChannelData(0)
    const ch2 = b.numberOfChannels > 1 ? b.getChannelData(1) : ch
    let i = 0
    while (i < extra && Math.abs(ch[i]) < 2e-4 && Math.abs(ch2[i]) < 2e-4) i++
    return i / b.sampleRate
  }

  /** 바늘 · 디머 두 이득을 함께 — 지금 값에서 목표로 */
  function fade(to: number, tau: number) {
    if (!ac || !needle || !dim) return
    const t = ac.currentTime
    for (const [g, v] of [
      [needle.gain, to * VOLUME],
      [dim.gain, to],
    ] as const) {
      g.cancelScheduledValues(t)
      g.setValueAtTime(g.value, t)
      g.setTargetAtTime(v, t, tau)
    }
  }

  function start() {
    if (!ac || !buf || !needle) return
    window.clearTimeout(stopTimer)
    if (!src) {
      const s = ac.createBufferSource()
      s.buffer = buf
      s.loop = true
      const from = leadIn(buf)
      s.loopStart = from
      s.loopEnd = from + LOOP_SAMPLES / LOOP_RATE
      s.connect(needle)
      s.start(ac.currentTime + 0.01, from)
      src = s
    }
    if (!noise) {
      noise = crackle(ac)
      noise.start()
    }
    fade(1, FADE_IN)
  }

  function stop() {
    if (!ac || !needle) return
    fade(0, FADE_OUT)
    window.clearTimeout(stopTimer)
    // 다 잦아든 뒤에 멈춘다 — 그 전에 다시 켜면(start) 이 멈춤을 거두고 그 자리에서 다시 차오른다
    stopTimer = window.setTimeout(() => {
      try {
        src?.stop()
        noise?.stop()
      } catch {
        /* 이미 멈춤 */
      }
      src = null
      noise = null
    }, STOP_AFTER)
  }

  document.addEventListener('visibilitychange', () => {
    if (!ac) return
    if (document.hidden) void ac.suspend()
    else if (down) void ac.resume()
  })

  return {
    prime() {
      const a = ensure()
      if (!a) return
      if (a.state === 'suspended') void a.resume()
      load()
    },
    drop() {
      setDown(true)
      if (ac?.state === 'suspended' && !document.hidden) void ac.resume()
      load()
      start()
    },
    lift() {
      setDown(false)
      stop()
    },
    setLevel(by, v) {
      levels[by] = v
      const k = levels.zone * levels.route
      if (k === levelK) return
      levelK = k
      if (!ac || !level) return
      const t = ac.currentTime
      level.gain.cancelScheduledValues(t)
      level.gain.setValueAtTime(level.gain.value, t)
      level.gain.setTargetAtTime(k, t, DUCK_TAU)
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
