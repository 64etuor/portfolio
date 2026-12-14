/**
 * Procedural SFX voices — the Voice builder and RECIPES. SfxEngine (engine.ts) uses them for every
 * tonal/UI sound and as the fallback for sampled ones; the level and timing contract is in engine.ts.
 */
import type { SfxName } from './engine'

const SILENT = 0.0001

// ── voice builder ───────────────────────────────────────────────────────────

export class Voice {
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

export const TONAL_SYNTH: ReadonlySet<SfxName> = new Set<SfxName>(['beep', 'lock', 'confirm', 'chime', 'chime2', 'pop'])

const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo)

export const RECIPES: Record<SfxName, Recipe> = {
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
