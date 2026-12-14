/**
 * Film SFX engine — Web Audio. Foley-like sample voices (one Pixabay sprite, decoded on /film
 * mount) plus procedural voices (RECIPES, recipes.ts) for everything tonal/UI-like; every sampled sound has a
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

import { RECIPES, TONAL_SYNTH, Voice } from './recipes'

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

export function createEngine() {
  return new SfxEngine()
}
export type { SfxEngine }
