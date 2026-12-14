/**
 * Film SFX engine — Web Audio. Foley-like sample voices (one Pixabay sprite, decoded on /film
 * mount) plus procedural voices (RECIPES) for everything tonal/UI-like; every sampled sound has a
 * procedural fallback, so a failed load only changes timbre.
 *
 * Graph:
 *   voice → voiceBus ─┬──────────────→ pauseGain → master → limiter → destination
 *                     └→ reverb(send) ─┘     ↑
 *   film score (<audio> → MediaElementSource) → musicBus (ducked 2–3 dB under accents) ┘
 *
 * Level budget (linear, pre-master; MASTER = 0.7):
 *   - samples are normalized to −1 dBFS in the sprite; a voice's level is SAMPLE[name].gain × opts.gain,
 *     every base gain ≤ 0.4 → ≤ 0.25 at the output (≤ −12 dBFS per voice);
 *   - procedural recipes sum to ≤ 0.34 → ≤ 0.24 at the output;
 *   - the score file is mastered to ≈ −24…−21 dBFS RMS and enters at FILM_SCORE.level (music.ts);
 *   - a DynamicsCompressor ceiling (−10 dBFS, 20:1, makeup gain trimmed) keeps the sum ≤ −6 dBFS.
 *
 * Timing: `play(name, { delay })` schedules the sound's HIT (its perceptual peak — a whoosh's
 * crest, a riser's top) `delay` s from now; the voice starts `lead(name)` s earlier. Callers that
 * want the hit on a picture event schedule at least LEAD_MAX[name] ahead (useFilmSoundCues).
 * Voices whose hit is still ahead can be cancelled (pause / rewind) — see cancelPending().
 *
 * SSR-safe: nothing touches `window` until a method is called on the client.
 */

export type SfxName =
  | 'cut'
  | 'whoosh'
  | 'swish'
  | 'boot'
  | 'beep'
  | 'tick'
  | 'type'
  | 'data'
  | 'scan'
  | 'lock'
  | 'reject'
  | 'seal'
  | 'confirm'
  | 'pulse'
  | 'count'
  | 'pop'
  | 'impact'
  | 'thud'
  | 'riser'
  | 'glitch'
  | 'crack'
  | 'chime'
  | 'chime2'

/** 'off' = muted by the user · 'on' = audible · 'blocked' = wants sound, waiting for a gesture */
export type SfxState = 'off' | 'on' | 'blocked'

export interface PlayOpts {
  /** level multiplier, clamped to [0, 1] (voices are pre-calibrated to the ceiling) */
  gain?: number
  /** frequency ratio (1 = as designed) */
  pitch?: number
  /** stereo position −1..1 */
  pan?: number
  /** seconds from now to the sound's HIT (scheduled on the audio clock) */
  delay?: number
}

const MASTER = 0.7
/** limiter ceiling (dBFS, pre-makeup); voices sit ≥ 2 dB below it on their own */
const LIMIT_DB = -10
const MAX_VOICES = 14
const STORAGE_KEY = 'pf.sfx.enabled'
const MIN_GAP: Partial<Record<SfxName, number>> = { type: 0.025, tick: 0.03, count: 0.03, pop: 0.03 }
const DEFAULT_GAP = 0.045
const SILENT = 0.0001
/** a drawn frame reaches the screen ≈ one 60 Hz frame after its rAF (filmT) */
const PICTURE_LAG_S = 0.016
const SPRITE_URL = '/audio/sfx/film-sfx.mp3'
const SPRITE_MAP_URL = '/audio/sfx/film-sfx.json'

/**
 * Music duck under the accents that carry the story: [depth (linear), hold (s), release τ (s)].
 * 0.71–0.84 = −3…−1.5 dB — the bed stays a bed; it just makes room for the hit.
 */
const DUCK: Partial<Record<SfxName, readonly [number, number, number]>> = {
  impact: [0.71, 0.3, 0.45],
  thud: [0.75, 0.2, 0.35],
  crack: [0.75, 0.15, 0.3],
  seal: [0.75, 0.15, 0.35],
  whoosh: [0.79, 0.2, 0.3],
  glitch: [0.79, 0.1, 0.25],
  chime: [0.79, 0.2, 0.4],
  riser: [0.84, 0.1, 0.3],
  confirm: [0.84, 0.15, 0.3],
}

/**
 * Sample voices: sprite key, base gain (≤ 0.4 → ≤ −12 dBFS out), reverb send, follows the
 * score's key (`tonal`), and `layer` = also play the procedural recipe underneath.
 * Only foley-like sprite slices are used (soft clicks, air moves, low hits). The sprite's HUD beeps,
 * bubble pop, glitch, sweep and notification chimes read as toy/arcade, so beep, data, scan, lock,
 * confirm, pop, glitch, riser and chime/chime2 are procedural (RECIPES), as are cut, boot, reject,
 * pulse and crack.
 */
interface SampleDef {
  key: string
  gain: number
  send?: number
  tonal?: boolean
  layer?: number
}
const SAMPLE: Partial<Record<SfxName, SampleDef>> = {
  tick: { key: 'tick', gain: 0.38, send: 0.06 },
  count: { key: 'tick', gain: 0.34, send: 0.04 },
  type: { key: 'type', gain: 0.36 },
  whoosh: { key: 'whoosh', gain: 0.38, send: 0.2 },
  swish: { key: 'swish', gain: 0.36, send: 0.12 },
  impact: { key: 'impact', gain: 0.4, send: 0.3 },
  thud: { key: 'thud', gain: 0.36, send: 0.15 },
  seal: { key: 'thud', gain: 0.3, send: 0.2, layer: 0.7 },
}

/** Procedural hit offsets (s from voice start to the perceptual peak). */
const SYNTH_LEAD: Partial<Record<SfxName, number>> = { whoosh: 0.32, swish: 0.16, riser: 0.9, thud: 0.004 }

/** Upper bound of lead() per sound — schedule at least this far ahead to land the hit on time. */
export const LEAD_MAX: Partial<Record<SfxName, number>> = { whoosh: 0.9, swish: 0.52, riser: 1.7, thud: 0.3, seal: 0.3, chime2: 0.15, glitch: 0.03 }

interface SpriteSound {
  start: number
  dur: number
  hit: number
}

type Ctor = typeof AudioContext

interface Pending {
  hit: number
  end: number
  out: GainNode
  sources: AudioScheduledSourceNode[]
}

class SfxEngine {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private pauseGain!: GainNode
  private voiceBus!: GainNode
  private reverbIn!: GainNode
  private musicBus!: GainNode
  private output!: GainNode
  private noiseBuf!: AudioBuffer
  private voices: Pending[] = []
  private lastPlayed = new Map<SfxName, number>()
  private pref: boolean | null = null
  private unlockArmed = false
  private suspendTimer: ReturnType<typeof setTimeout> | null = null
  private listeners = new Set<() => void>()
  private sprite: AudioBuffer | null = null
  private spriteMap: Record<string, SpriteSound> | null = null
  private spriteShift = 0
  private spriteLoad: Promise<boolean> | null = null
  private tune = 1
  /** 0..1 level on top of MASTER — the home TV's volume knob. 1 = the mixed level. */
  private volume = 1
  /** dev/QA hook: called for every voice actually started (hit time on the audio clock) */
  onPlay: ((name: SfxName, hit: number, sampled: boolean) => void) | null = null

  // ── preference / state ────────────────────────────────────────────────────

  get enabled(): boolean {
    if (this.pref === null) {
      if (typeof window === 'undefined') return true
      try {
        this.pref = window.localStorage.getItem(STORAGE_KEY) !== '0'
      } catch {
        this.pref = true
      }
    }
    return this.pref
  }

  get state(): SfxState {
    if (!this.enabled) return 'off'
    return this.ctx?.state === 'running' ? 'on' : 'blocked'
  }

  /** AudioContext state (for tests/diagnostics). */
  get contextState(): AudioContextState | 'none' {
    return this.ctx ? this.ctx.state : 'none'
  }

  /** true once the sample sprite is decoded (false → procedural voices). */
  get samplesReady(): boolean {
    return !!this.sprite
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  getState = (): SfxState => this.state

  private emit() {
    this.listeners.forEach((fn) => fn())
  }

  // ── lifecycle ─────────────────────────────────────────────────────────────

  /**
   * Create/resume the context if the page already has user activation (sticky
   * activation survives client-side navigation); otherwise arm a one-shot
   * gesture listener. Idempotent.
   */
  prime(): void {
    if (typeof window === 'undefined' || !this.enabled) return
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation
    if (!this.ctx && ua && !ua.hasBeenActive) {
      this.armUnlock()
      this.emit()
      return
    }
    this.wake()
  }

  /**
   * Fetch + decode the SFX sprite (once). Called on /film mount only; decoding uses an
   * OfflineAudioContext, so it needs no user gesture. Resolves false on failure (synth fallback).
   */
  loadSamples(url = SPRITE_URL, mapUrl = SPRITE_MAP_URL): Promise<boolean> {
    if (typeof window === 'undefined') return Promise.resolve(false)
    if (this.spriteLoad) return this.spriteLoad
    const OAC = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext
    if (!OAC) return (this.spriteLoad = Promise.resolve(false))
    this.spriteLoad = Promise.all([
      fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))),
      fetch(mapUrl).then((r) => (r.ok ? r.json() : Promise.reject(r.status))),
    ])
      .then(async ([bin, map]: [ArrayBuffer, { firstOnset: number; sounds: Record<string, SpriteSound> }]) => {
        const buf = await new OAC(1, 1, 44100).decodeAudioData(bin)
        // Decoders differ in how much encoder delay they trim: locate the first sound and shift.
        const d = buf.getChannelData(0)
        let i = 0
        while (i < d.length && Math.abs(d[i]) < 0.01) i++
        this.spriteShift = i / buf.sampleRate - map.firstOnset
        this.sprite = buf
        this.spriteMap = map.sounds
        return true
      })
      .catch(() => {
        this.spriteLoad = null // allow a retry on the next mount
        return false
      })
    return this.spriteLoad
  }

  /** Semitone offset applied to tonal sounds so they sit in the score's key. */
  setTune(semitones: number): void {
    this.tune = Math.pow(2, semitones / 12)
  }

  setEnabled(on: boolean): void {
    if (typeof window === 'undefined') return
    this.pref = on
    try {
      window.localStorage.setItem(STORAGE_KEY, on ? '1' : '0')
    } catch {
      /* private mode — keep in memory */
    }
    if (this.suspendTimer) {
      clearTimeout(this.suspendTimer)
      this.suspendTimer = null
    }
    if (on) {
      this.wake()
    } else if (this.ctx) {
      const ctx = this.ctx
      this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.12)
      // Stop burning CPU once the fade has settled.
      this.suspendTimer = setTimeout(() => {
        this.suspendTimer = null
        if (!this.enabled) void ctx.suspend().then(() => this.emit())
      }, 700)
    }
    this.emit()
  }

  /** Output level 0..1 (the home TV's volume knob). Mute stays setEnabled's job. */
  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v))
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running' || !this.enabled) return
    this.master.gain.cancelScheduledValues(ctx.currentTime)
    this.master.gain.setTargetAtTime(MASTER * this.volume, ctx.currentTime, 0.05)
  }

  /** Film pause: fade everything (incl. reverb tails) out / back in. */
  setPaused(paused: boolean): void {
    if (!this.ctx) return
    if (paused) this.cancelPending()
    this.pauseGain.gain.setTargetAtTime(paused ? 0 : 1, this.ctx.currentTime, paused ? 0.06 : 0.15)
  }

  /**
   * Drop every voice whose hit is still ahead (its lead-in may already be sounding) — used on
   * pause and rewind so nothing lands on the wrong picture. Ringing tails are left alone.
   */
  cancelPending(): void {
    const ctx = this.ctx
    if (!ctx) return
    const now = ctx.currentTime
    this.voices = this.voices.filter((v) => {
      if (v.hit <= now + 0.005) return v.end > now
      v.out.gain.cancelScheduledValues(now)
      v.out.gain.setTargetAtTime(0, now, 0.02)
      for (const s of v.sources) {
        try {
          s.stop(now + 0.12)
        } catch {
          /* not started yet / already stopped */
        }
      }
      return false
    })
  }

  /** Cut every pending/ringing one-shot (e.g. leaving the film). Music untouched (see music.ts). */
  stopAll(): void {
    const ctx = this.ctx
    if (!ctx) return
    const old = this.voiceBus
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.03)
    setTimeout(() => old.disconnect(), 400)
    this.voiceBus = ctx.createGain()
    this.voiceBus.connect(this.pauseGain)
    this.voiceBus.connect(this.reverbIn)
    this.voices = []
  }

  private wake() {
    const ctx = this.ensureCtx()
    if (!ctx) return
    if (ctx.state !== 'running') {
      ctx.resume().then(
        () => {
          if (ctx.state !== 'running') this.armUnlock()
          this.afterRunning()
        },
        () => this.armUnlock(),
      )
      // resume() may stay pending forever without activation — arm the fallback now.
      this.armUnlock()
    } else {
      this.afterRunning()
    }
  }

  private afterRunning() {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running' || !this.enabled) return this.emit()
    this.master.gain.cancelScheduledValues(ctx.currentTime)
    this.master.gain.setTargetAtTime(MASTER * this.volume, ctx.currentTime, 0.15)
    this.emit()
  }

  private armUnlock() {
    if (this.unlockArmed || typeof window === 'undefined') return
    this.unlockArmed = true
    const events = ['pointerdown', 'keydown', 'touchend'] as const
    const onGesture = () => {
      events.forEach((e) => window.removeEventListener(e, onGesture, true))
      this.unlockArmed = false
      if (this.enabled) this.wake()
    }
    events.forEach((e) => window.addEventListener(e, onGesture, { capture: true, passive: true }))
  }

  private ensureCtx(): AudioContext | null {
    if (this.ctx) return this.ctx
    if (typeof window === 'undefined') return null
    const AC: Ctor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext
    if (!AC) return null
    const ctx = new AC({ latencyHint: 'interactive' })
    this.attachContext(ctx)
    ctx.onstatechange = () => {
      if (ctx.state !== 'running' && this.enabled && !this.suspendTimer) this.armUnlock()
      this.emit()
    }
    return ctx
  }

  /** Build the graph on `ctx` (also used by the offline preview render, .omc/score). */
  attachContext(ctx: BaseAudioContext): void {
    this.ctx = ctx as AudioContext

    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = LIMIT_DB
    limiter.knee.value = 0
    limiter.ratio.value = 20
    limiter.attack.value = 0.002
    limiter.release.value = 0.2
    // DynamicsCompressorNode applies automatic makeup gain (spec/Blink: (1/g(0 dBFS))^0.6,
    // g(0) = threshold·(1 − 1/ratio) dB). Trim it back off so it is a pure ceiling.
    const trim = ctx.createGain()
    trim.gain.value = Math.pow(10, (0.6 * LIMIT_DB * (1 - 1 / 20)) / 20)
    limiter.connect(trim).connect(ctx.destination)
    this.output = trim

    this.master = ctx.createGain()
    this.master.gain.value = 0 // faded in by afterRunning()
    this.master.connect(limiter)

    this.pauseGain = ctx.createGain()
    this.pauseGain.connect(this.master)

    // Procedural stereo room: decaying, progressively darkened noise.
    const conv = ctx.createConvolver()
    conv.buffer = this.makeImpulse(ctx, 1.8)
    const wet = ctx.createGain()
    wet.gain.value = 0.3
    this.reverbIn = ctx.createGain()
    this.reverbIn.connect(conv).connect(wet).connect(this.pauseGain)

    this.voiceBus = ctx.createGain()
    this.voiceBus.connect(this.pauseGain)

    this.musicBus = ctx.createGain()
    this.musicBus.connect(this.pauseGain)

    // One shared 2 s white-noise buffer; voices read it from random offsets.
    const len = ctx.sampleRate * 2
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = this.noiseBuf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  }

  /** Offline preview only: master at its running level without a live context. */
  forceRunning(): void {
    if (this.ctx) this.master.gain.value = MASTER
  }

  private makeImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds)
    const buf = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch)
      let lp = 0
      for (let i = 0; i < len; i++) {
        const x = i / len
        // one-pole lowpass whose coefficient closes over time → tail gets darker
        const k = 0.55 - 0.45 * x
        lp += k * (Math.random() * 2 - 1 - lp)
        const pre = i < ctx.sampleRate * 0.012 ? 0 : 1 // 12 ms pre-delay
        d[i] = lp * pre * Math.pow(1 - x, 3.2)
      }
    }
    return buf
  }

  // ── one-shots ─────────────────────────────────────────────────────────────

  /**
   * How much later than its context time a sound is heard, minus the ~1 frame a picture takes to
   * reach the screen (s, 0…0.1). Subtract it from a delay to land the sound WITH the picture.
   */
  outputLag(): number {
    const c = this.ctx as (AudioContext & { outputLatency?: number }) | null
    if (!c || !('baseLatency' in c)) return 0
    const l = (c.baseLatency || 0) + (c.outputLatency || 0)
    return Math.max(0, Math.min(0.1, l - PICTURE_LAG_S))
  }

  /** Seconds from voice start to the hit for `name` with the current bank. */
  lead(name: SfxName): number {
    const s = SAMPLE[name]
    const m = s && this.sprite && this.spriteMap?.[s.key]
    return m ? m.hit : (SYNTH_LEAD[name] ?? 0)
  }

  /** `offline` = scheduling into an OfflineAudioContext before rendering (preview script). */
  play(name: SfxName, opts: PlayOpts = {}, offline = false): void {
    const ctx = this.ctx
    if (!ctx || (!offline && (ctx.state !== 'running' || !this.enabled))) return
    const now = ctx.currentTime
    const hit = now + 0.01 + Math.max(0, opts.delay ?? 0)

    // voice cap + per-name rate limit (on hit times)
    this.voices = this.voices.filter((v) => v.end > now)
    if (this.voices.filter((v) => v.hit - 0.05 <= hit && v.end > hit).length >= MAX_VOICES) return
    const last = this.lastPlayed.get(name)
    if (last !== undefined && Math.abs(hit - last) < (MIN_GAP[name] ?? DEFAULT_GAP)) return
    this.lastPlayed.set(name, hit)

    const level = Math.min(1, Math.max(0, opts.gain ?? 1))
    const s = SAMPLE[name]
    const m = s && this.sprite && this.spriteMap?.[s.key]
    let v: Voice
    if (s && m && this.sprite) {
      const rate = (opts.pitch ?? 1) * (s.tonal ? this.tune : 1)
      v = new Voice(ctx, this.noiseBuf, this.voiceBus, this.reverbIn, level * s.gain, opts.pan ?? 0, now)
      v.reverb(s.send ?? 0).sample(this.sprite, m.start + this.spriteShift, m.dur, m.hit, hit, rate)
      if (s.layer) {
        const lv = new Voice(ctx, this.noiseBuf, this.voiceBus, this.reverbIn, level * s.layer, opts.pan ?? 0, now)
        RECIPES[name](lv, hit, opts.pitch ?? 1)
        this.voices.push({ hit, end: lv.finish(), out: lv.outNode, sources: lv.sources })
      }
    } else {
      const p = (opts.pitch ?? 1) * (TONAL_SYNTH.has(name) ? this.tune : 1)
      v = new Voice(ctx, this.noiseBuf, this.voiceBus, this.reverbIn, level, opts.pan ?? 0, now)
      RECIPES[name](v, Math.max(now + 0.005, hit - (SYNTH_LEAD[name] ?? 0)), p)
    }
    this.voices.push({ hit, end: v.finish(), out: v.outNode, sources: v.sources })
    const duck = DUCK[name]
    if (duck) this.duck(hit, duck[0], duck[1], duck[2])
    this.onPlay?.(name, hit, !!m)
  }

  /**
   * Dip the music bus at audio time `t` to `depth`, hold, then recover with τ = `release`.
   * Events already running (an earlier duck's release) are kept, so overlapping ducks
   * glide from the current value instead of jumping.
   */
  duck(t: number, depth = 0.8, hold = 0.12, release = 0.3): void {
    if (!this.ctx) return
    const g = this.musicBus.gain
    g.cancelScheduledValues(t)
    g.setTargetAtTime(depth, t, 0.015)
    g.setTargetAtTime(1, t + hold, release)
  }

  /**
   * Fire `name` once when a scene timeline crosses `at` while running forward.
   * Skips loops/rewinds (prevT > t). Returns true when it fired.
   */
  cue(prevT: number, t: number, at: number, name: SfxName, opts?: PlayOpts): boolean {
    if (prevT > t || !(prevT < at && t >= at)) return false
    this.play(name, opts)
    return true
  }

  // ── music bus (film score) ───────────────────────────────────────────────

  /** Live context + the bus the score feeds (null until the context exists). */
  musicTarget(): { ctx: AudioContext; bus: AudioNode } | null {
    return this.ctx ? { ctx: this.ctx, bus: this.musicBus } : null
  }

  /** Dev/QA only: taps on the final (post-limiter) output, the music bus and the (dry) voice bus. */
  devTaps(): { ctx: AudioContext; output: AudioNode; music: AudioNode; voices: AudioNode } | null {
    return this.ctx ? { ctx: this.ctx, output: this.output, music: this.musicBus, voices: this.voiceBus } : null
  }
}

// ── voice builder ───────────────────────────────────────────────────────────

class Voice {
  private out: GainNode
  private send: GainNode
  private end = 0
  private last: AudioScheduledSourceNode | null = null
  readonly sources: AudioScheduledSourceNode[] = []

  constructor(
    private ctx: BaseAudioContext,
    private noiseBuf: AudioBuffer,
    bus: AudioNode,
    reverb: AudioNode,
    level: number,
    pan: number,
    private now: number,
  ) {
    this.out = ctx.createGain()
    this.out.gain.value = level
    this.send = ctx.createGain()
    this.send.gain.value = 0
    let head: AudioNode = this.out
    if (pan) {
      const p = ctx.createStereoPanner()
      p.pan.value = Math.max(-1, Math.min(1, pan))
      head.connect(p)
      head = p
    }
    head.connect(bus)
    head.connect(this.send)
    this.send.connect(reverb)
  }

  get outNode(): GainNode {
    return this.out
  }

  reverb(amount: number) {
    this.send.gain.value = amount
    return this
  }

  /**
   * Play sprite slice [start, start+dur) so that its hit (offset `hitOff` s into the slice at
   * rate 1) lands on audio time `hit`. A start in the past skips into the slice instead.
   */
  sample(buf: AudioBuffer, start: number, dur: number, hitOff: number, hit: number, rate: number) {
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    src.playbackRate.value = rate
    let t = hit - hitOff / rate
    let skip = 0
    const earliest = this.now + 0.005
    if (t < earliest) {
      skip = (earliest - t) * rate
      t = earliest
    }
    if (skip >= dur) return this
    const g = this.ctx.createGain()
    // 3 ms fades guard the slice edges (and a skipped-into start)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(1, t + 0.003)
    const len = (dur - skip) / rate
    g.gain.setValueAtTime(1, t + len - 0.004)
    g.gain.linearRampToValueAtTime(0, t + len)
    src.connect(g).connect(this.out)
    this.track(src, t, t + len + 0.01, Math.max(0, start + skip), dur - skip)
    return this
  }

  /**
   * Attack/decay envelope on a fresh gain node feeding `dest` (default: voice out).
   * `swell` = exponential attack (a reversed-decay build: quiet for most of `a`, blooming into the peak).
   */
  private env(t: number, peak: number, a: number, d: number, dest: AudioNode = this.out, swell = false): GainNode {
    const g = this.ctx.createGain()
    if (swell) {
      g.gain.setValueAtTime(SILENT, t)
      g.gain.exponentialRampToValueAtTime(peak, t + a)
    } else {
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(peak, t + a)
    }
    g.gain.exponentialRampToValueAtTime(SILENT, t + a + d)
    g.gain.setValueAtTime(0, t + a + d + 0.005)
    g.connect(dest)
    return g
  }

  private track(src: AudioScheduledSourceNode, start: number, stop: number, offset?: number, dur?: number) {
    if (offset !== undefined && src instanceof AudioBufferSourceNode) src.start(start, offset, dur)
    else src.start(start)
    src.stop(stop)
    this.sources.push(src)
    if (stop >= this.end) {
      this.end = stop
      this.last = src
    }
  }

  /** Oscillator with optional exponential pitch glide f0→f1 over `glide` s. */
  tone(o: { t: number; f0: number; f1?: number; glide?: number; type?: OscillatorType; peak: number; a: number; d: number; detune?: number; lowpass?: number; swell?: boolean }) {
    const osc = this.ctx.createOscillator()
    osc.type = o.type ?? 'sine'
    osc.detune.value = o.detune ?? 0
    osc.frequency.setValueAtTime(o.f0, o.t)
    if (o.f1 !== undefined) osc.frequency.exponentialRampToValueAtTime(o.f1, o.t + (o.glide ?? o.a + o.d))
    const g = this.env(o.t, o.peak, o.a, o.d, this.out, o.swell)
    if (o.lowpass) {
      const f = this.ctx.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = o.lowpass
      osc.connect(f).connect(g)
    } else {
      osc.connect(g)
    }
    this.track(osc, o.t, o.t + o.a + o.d + 0.02)
    return this
  }

  /** Filtered noise burst; optional filter sweep through f0→fMid→f1 and pan sweep. */
  noise(o: {
    t: number
    filter: BiquadFilterType
    f0: number
    fMid?: number
    f1?: number
    q?: number
    peak: number
    a: number
    d: number
    panFrom?: number
    panTo?: number
    swell?: boolean
  }) {
    const src = this.ctx.createBufferSource()
    src.buffer = this.noiseBuf
    const f = this.ctx.createBiquadFilter()
    f.type = o.filter
    f.Q.value = o.q ?? 0.8
    const dur = o.a + o.d
    f.frequency.setValueAtTime(o.f0, o.t)
    if (o.fMid !== undefined) f.frequency.exponentialRampToValueAtTime(o.fMid, o.t + o.a)
    if (o.f1 !== undefined) f.frequency.exponentialRampToValueAtTime(o.f1, o.t + dur)
    let dest: AudioNode = this.out
    if (o.panFrom !== undefined) {
      const p = this.ctx.createStereoPanner()
      p.pan.setValueAtTime(o.panFrom, o.t)
      p.pan.linearRampToValueAtTime(o.panTo ?? 0, o.t + dur)
      p.connect(this.out)
      dest = p
    }
    const g = this.env(o.t, o.peak, o.a, o.d, dest, o.swell)
    src.connect(f).connect(g)
    this.track(src, o.t, o.t + dur + 0.02, Math.random() * Math.max(0, this.noiseBuf.duration - dur - 0.05)) // long voices (riser) must not run off the 2 s buffer
    return this
  }

  /** Returns the voice's end time; tears the voice down when its last source ends. */
  finish(): number {
    const out = this.out
    const send = this.send
    if (this.last) {
      this.last.onended = () => {
        out.disconnect()
        send.disconnect()
      }
    } else {
      out.disconnect()
      send.disconnect()
    }
    return this.end
  }
}

// ── recipes (procedural; the only voice for everything not in SAMPLE, fallback for the rest) ────
// Peaks are pre-master amplitudes; each recipe's Σpeak (of layers sounding together) ≤ 0.34.
// Band-passed noise carries ≈ ¼ of its `peak` in RMS, so click layers are set higher than tones.
// Palette: foley and hardware, not arcade — contact clicks (short band-passed noise), felt/wood
// bodies (damped low sines, small settling glides only), mains hum, filtered-noise air, and
// glass-like tones built from detuned pairs + inharmonic partials with exponential decays.

type Recipe = (v: Voice, t: number, p: number) => void

const TONAL_SYNTH: ReadonlySet<SfxName> = new Set<SfxName>(['beep', 'lock', 'confirm', 'chime', 'chime2', 'pop'])

const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo)

const RECIPES: Record<SfxName, Recipe> = {
  // Picture cut: a felt-covered low thump — damped body that only settles a little (no kick drop),
  // its 2nd harmonic for small speakers, and a dull lowpassed contact.
  cut: (v, t, p) => {
    v.reverb(0.08)
      .tone({ t, f0: 66 * p, f1: 54 * p, glide: 0.1, peak: 0.2, a: 0.006, d: 0.26 })
      .tone({ t, f0: 132 * p, f1: 110 * p, glide: 0.07, peak: 0.045, a: 0.004, d: 0.09 })
      .noise({ t, filter: 'lowpass', f0: 1100 * p, f1: 180, q: 0.5, peak: 0.08, a: 0.002, d: 0.07 })
  },
  // Airy whoosh: band-passed noise sweeping 280→2200→500 Hz, panning L→R.
  whoosh: (v, t, p) => {
    v.reverb(0.35).noise({ t, filter: 'bandpass', f0: 280 * p, fMid: 2200 * p, f1: 500 * p, q: 0.9, peak: 0.22, a: 0.32, d: 0.42, panFrom: -0.5, panTo: 0.5 })
  },
  // Short swish: a quicker, darker whoosh.
  swish: (v, t, p) => {
    v.reverb(0.2).noise({ t, filter: 'bandpass', f0: 400 * p, fMid: 1800 * p, f1: 600 * p, q: 1, peak: 0.18, a: 0.16, d: 0.24, panFrom: 0.3, panTo: -0.3 })
  },
  // Power-on: relay clack (contact + armature seat), mains hum swelling in (55/110/165 Hz, detuned),
  // and a soft lowpassed degauss bloom. No chirp.
  boot: (v, t, p) => {
    v.reverb(0.2)
      .noise({ t, filter: 'bandpass', f0: 2400 * p, q: 1.6, peak: 0.16, a: 0.001, d: 0.018 })
      .noise({ t: t + 0.022, filter: 'bandpass', f0: 1300 * p, q: 1.4, peak: 0.12, a: 0.001, d: 0.03 })
      .tone({ t: t + 0.02, f0: 55 * p, peak: 0.09, a: 0.12, d: 0.9, lowpass: 400 })
      .tone({ t: t + 0.02, f0: 110 * p, detune: 6, peak: 0.045, a: 0.15, d: 0.7 })
      .tone({ t: t + 0.02, f0: 165 * p, detune: -5, peak: 0.02, a: 0.18, d: 0.5 })
      .noise({ t: t + 0.03, filter: 'lowpass', f0: 420 * p, f1: 120, q: 0.7, peak: 0.08, a: 0.06, d: 0.5 })
  },
  // Glass tap (C5 → the score's key): mallet contact, a fundamental with a slow-beating detuned twin,
  // and a fast-dying inharmonic strike partial. Short exponential decay — a tap, not a held beep.
  beep: (v, t, p) => {
    v.reverb(0.2)
      .noise({ t, filter: 'bandpass', f0: 3800 * p, q: 2, peak: 0.14, a: 0.001, d: 0.008 })
      .tone({ t, f0: 523.25 * p, peak: 0.16, a: 0.003, d: 0.34 })
      .tone({ t, f0: 523.25 * p, detune: 7, peak: 0.065, a: 0.005, d: 0.26 })
      .tone({ t, f0: 523.25 * 2.76 * p, peak: 0.035, a: 0.002, d: 0.07 })
  },
  // Soft click (sprite fallback): band-passed contact + a thin high edge.
  tick: (v, t, p) => {
    v.reverb(0.08)
      .noise({ t, filter: 'bandpass', f0: 3000 * p, q: 1.8, peak: 0.3, a: 0.001, d: 0.012 })
      .noise({ t, filter: 'highpass', f0: 6000 * p, peak: 0.05, a: 0.0005, d: 0.006 })
  },
  // Keystroke: 10 ms band-passed noise click around 3.5–5 kHz (randomised).
  type: (v, t, p) => {
    v.noise({ t, filter: 'bandpass', f0: (3500 + Math.random() * 1500) * p, q: 2.5, peak: 0.15, a: 0.001, d: 0.012 })
  },
  // Data: relay/drive-head chatter — ~14 tiny contact clicks with jittered timing, pitch and pan over
  // a faint high hiss and one soft seek knock. A texture, never a melody.
  data: (v, t, p) => {
    v.reverb(0.08)
      .noise({ t, filter: 'bandpass', f0: 5200 * p, q: 0.6, peak: 0.06, a: 0.12, d: 0.6 })
      .tone({ t, f0: 180 * p, peak: 0.06, a: 0.002, d: 0.05, lowpass: 600 })
    for (let i = 0; i < 14; i++) {
      const pan = rand(-0.35, 0.35)
      v.noise({
        t: t + i * 0.048 + rand(0, 0.022),
        filter: 'bandpass',
        f0: rand(1700, 4300) * p,
        q: 3,
        peak: rand(0.32, 0.5),
        a: 0.0008,
        d: rand(0.005, 0.013),
        panFrom: pan,
        panTo: pan,
      })
    }
  },
  // Scan: an optical light-bar pass — resonant band of noise rising and settling while it crosses
  // the stereo field, a little air on top, a warm carriage-motor hum underneath.
  scan: (v, t, p) => {
    v.reverb(0.22)
      .noise({ t, filter: 'bandpass', f0: 700 * p, fMid: 3400 * p, f1: 2000 * p, q: 2.2, peak: 0.45, a: 0.36, d: 0.44, panFrom: -0.45, panTo: 0.45 })
      .noise({ t, filter: 'highpass', f0: 6500, peak: 0.07, a: 0.3, d: 0.35 })
      .tone({ t, type: 'sawtooth', f0: 98 * p, peak: 0.06, a: 0.08, d: 0.7, lowpass: 260 })
  },
  // Lock: a latch — light contact click, then the heavier seat 42 ms later on a short wooden body
  // with a faint damped metal ring (tonal: follows the score's key).
  lock: (v, t, p) => {
    v.reverb(0.14)
      .noise({ t, filter: 'bandpass', f0: 3000 * p, q: 2.2, peak: 0.28, a: 0.0008, d: 0.01 })
      .noise({ t: t + 0.042, filter: 'bandpass', f0: 1600 * p, q: 1.8, peak: 0.38, a: 0.001, d: 0.022 })
      .tone({ t: t + 0.042, f0: 92 * p, f1: 78 * p, glide: 0.05, peak: 0.16, a: 0.003, d: 0.12 })
      .tone({ t: t + 0.042, f0: 783.99 * p, peak: 0.04, a: 0.002, d: 0.18 })
      .tone({ t: t + 0.042, f0: 783.99 * 2.76 * p, peak: 0.012, a: 0.001, d: 0.05 })
  },
  // Reject: two muted knocks, the second lower and longer — a felt "no", no tones gliding down.
  reject: (v, t, p) => {
    v.reverb(0.1)
      .noise({ t, filter: 'bandpass', f0: 420 * p, q: 3, peak: 0.36, a: 0.002, d: 0.06 })
      .tone({ t, f0: 150 * p, peak: 0.08, a: 0.003, d: 0.1, lowpass: 600 })
      .noise({ t: t + 0.13, filter: 'bandpass', f0: 330 * p, q: 3, peak: 0.34, a: 0.002, d: 0.08 })
      .tone({ t: t + 0.13, f0: 118 * p, peak: 0.08, a: 0.003, d: 0.16, lowpass: 600 })
  },
  // Seal (layered under the thud sample): a rubber stamp — paper slap, damped body, wooden knock.
  seal: (v, t, p) => {
    v.reverb(0.2)
      .noise({ t, filter: 'lowpass', f0: 2600 * p, f1: 500, q: 0.6, peak: 0.14, a: 0.001, d: 0.05 })
      .tone({ t, f0: 96 * p, f1: 72 * p, glide: 0.06, peak: 0.14, a: 0.003, d: 0.22 })
      .noise({ t: t + 0.004, filter: 'bandpass', f0: 900 * p, q: 1.2, peak: 0.08, a: 0.002, d: 0.09 })
  },
  // Confirm: a soft chord bloom (C5·G5·C6 → key), lightly strummed 30 ms, each note a detuned pair
  // with a gentle attack, over a quiet tap — warm resolution, not an arpeggio jingle.
  confirm: (v, t, p) => {
    v.reverb(0.42).noise({ t, filter: 'bandpass', f0: 3200 * p, q: 1.5, peak: 0.1, a: 0.001, d: 0.01 })
    ;(
      [
        [523.25, 0.085, 1.1],
        [783.99, 0.06, 0.95],
        [1046.5, 0.04, 0.8],
      ] as const
    ).forEach(([f, pk, d], i) => {
      v.tone({ t: t + i * 0.03, f0: f * p, peak: pk, a: 0.012, d, lowpass: 3500 })
      v.tone({ t: t + i * 0.03, f0: f * p, detune: i % 2 ? -6 : 6, peak: pk * 0.5, a: 0.02, d: d * 0.8 })
    })
  },
  // Pulse: a sub bloom (56 Hz + harmonic for small speakers) with a lowpassed air push.
  pulse: (v, t, p) => {
    v.reverb(0.12)
      .tone({ t, f0: 56 * p, peak: 0.16, a: 0.04, d: 0.5 })
      .tone({ t, f0: 112 * p, detune: 8, peak: 0.04, a: 0.03, d: 0.25 })
      .noise({ t, filter: 'lowpass', f0: 320 * p, q: 0.7, peak: 0.1, a: 0.035, d: 0.25 })
  },
  // Counter step: a narrow contact click whose band follows `pitch` (rising runs stay rising).
  count: (v, t, p) => {
    v.noise({ t, filter: 'bandpass', f0: 2200 * p, q: 3, peak: 0.34, a: 0.001, d: 0.01 })
  },
  // Pop (element appears): a woodblock tap — tactile contact, a damped G4 body (→ key) with a tiny
  // mallet settle and one inharmonic partial. ~60 ms, steps with `pitch`.
  pop: (v, t, p) => {
    v.reverb(0.1)
      .noise({ t, filter: 'bandpass', f0: 1800 * p, q: 1.4, peak: 0.3, a: 0.001, d: 0.012 })
      .tone({ t, f0: 392 * p * 1.03, f1: 392 * p, glide: 0.03, peak: 0.17, a: 0.002, d: 0.07, lowpass: 1800 })
      .tone({ t, f0: 392 * 3.9 * p, peak: 0.03, a: 0.001, d: 0.02 })
  },
  // Impact: deep 90→32 Hz drop + low-passed noise body, long reverb bloom.
  impact: (v, t, p) => {
    v.reverb(0.45)
      .tone({ t, f0: 90 * p, f1: 32 * p, glide: 0.6, peak: 0.24, a: 0.005, d: 1.3 })
      .noise({ t, filter: 'lowpass', f0: 2200, f1: 180, peak: 0.09, a: 0.004, d: 0.6 })
  },
  // Thud: short, soft low knock.
  thud: (v, t, p) => {
    v.reverb(0.15)
      .tone({ t, f0: 80 * p, f1: 40 * p, glide: 0.18, peak: 0.24, a: 0.004, d: 0.4 })
      .noise({ t, filter: 'lowpass', f0: 900, f1: 200, peak: 0.05, a: 0.003, d: 0.12 })
  },
  // Riser: a reversed-cymbal style swell — band of noise opening 900 Hz→5 kHz on an exponential
  // build, air on top, sub pressure rising in level (not pitch); everything stops on the hit (+0.9 s).
  riser: (v, t, p) => {
    v.reverb(0.35)
      .noise({ t, filter: 'bandpass', f0: 900 * p, fMid: 5000 * p, f1: 6000 * p, q: 0.8, peak: 0.16, a: 0.9, d: 0.12, panFrom: -0.2, panTo: 0.2, swell: true })
      .noise({ t: t + 0.3, filter: 'highpass', f0: 7000, peak: 0.05, a: 0.6, d: 0.08, swell: true })
      .tone({ t, f0: 55 * p, peak: 0.08, a: 0.9, d: 0.2, swell: true })
      .tone({ t, f0: 110 * p, detune: 5, peak: 0.03, a: 0.9, d: 0.15, swell: true })
  },
  // Glitch: a signal dropout — a few tiny static bursts scattered over ~0.12 s, a mains-hum blip and
  // a crackle of air. Tape/cable trouble rather than a video-game zap.
  glitch: (v, t, p) => {
    v.reverb(0.06).tone({ t, type: 'sawtooth', f0: 60, peak: 0.08, a: 0.001, d: 0.05, lowpass: 220 }).noise({ t, filter: 'highpass', f0: 7000, peak: 0.08, a: 0.001, d: 0.12 })
    for (const dt of [0, 0.018, 0.041, 0.07, 0.11]) {
      const pan = rand(-0.4, 0.4)
      v.noise({ t: t + dt, filter: 'bandpass', f0: rand(900, 5000) * p, q: 0.9, peak: rand(0.26, 0.4), a: 0.0005, d: rand(0.008, 0.02), panFrom: pan, panTo: pan })
    }
  },
  // Crack: sharp high transient + a darkening band-passed noise tail + a short low knock.
  crack: (v, t, p) => {
    v.reverb(0.25)
      .noise({ t, filter: 'highpass', f0: 3000 * p, peak: 0.13, a: 0.001, d: 0.03 })
      .noise({ t: t + 0.004, filter: 'bandpass', f0: 2600 * p, f1: 500 * p, q: 1.1, peak: 0.06, a: 0.003, d: 0.38 })
      .tone({ t, f0: 150 * p, f1: 60 * p, glide: 0.12, peak: 0.1, a: 0.002, d: 0.2 })
  },
  // Chime: a soft struck-glass bell (C6 → key) — strike, fundamental + slow-beating twin, a low C5
  // body, octave and an inharmonic glint dying first, and a breath of high air; long room tail.
  chime: (v, t, p) => {
    v.reverb(0.5)
      .noise({ t, filter: 'bandpass', f0: 5200 * p, q: 2, peak: 0.07, a: 0.001, d: 0.006 })
      .tone({ t, f0: 1046.5 * p, peak: 0.09, a: 0.006, d: 2.0 })
      .tone({ t, f0: 1046.5 * p, detune: 5, peak: 0.045, a: 0.01, d: 1.6 })
      .tone({ t, f0: 523.25 * p, peak: 0.045, a: 0.02, d: 1.4 })
      .tone({ t, f0: 1046.5 * 2.0 * p, detune: -3, peak: 0.015, a: 0.004, d: 0.8 })
      .tone({ t, f0: 1046.5 * 2.92 * p, peak: 0.006, a: 0.003, d: 0.35 })
      .noise({ t: t + 0.02, filter: 'highpass', f0: 8000, peak: 0.015, a: 0.25, d: 0.8 })
  },
  // Chime 2: the same bell a fourth lower (G5).
  chime2: (v, t, p) => RECIPES.chime(v, t, 0.749 * p),
}

export function createEngine() {
  return new SfxEngine()
}
export type { SfxEngine }
