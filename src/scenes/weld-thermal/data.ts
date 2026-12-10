type WeldRegime = 'conduction' | 'keyhole' | 'seam' | 'doe'
type WeldPath = 'line' | 'curve' | 'contour' | 'stitch'

export interface WeldProgram {
  yr: string
  regime: WeldRegime
  path: WeldPath
  seamMM: number
  fiber: number
  gas: string
  focal: string
  pulseE: number
  peakKW: number
  pulseMs: number
  prf: number
  spotMM: number
  defocus: number
  travel: number
  penet: number
  beadW: number
  spatter: string
}

export const PROGRAMS = [
  {
    yr: 'CONDUCTION',
    regime: 'conduction',
    path: 'line',
    seamMM: 120,
    fiber: 400,
    gas: 'Ar 15 L/min',
    focal: 'f160',
    pulseE: 9.0,
    peakKW: 1.8,
    pulseMs: 5.0,
    prf: 12,
    spotMM: 0.60,
    defocus: 1.2,
    travel: 5.0,
    penet: 0.35,
    beadW: 1.10,
    spatter: 'NONE',
  },
  {
    yr: 'KEYHOLE',
    regime: 'keyhole',
    path: 'curve',
    seamMM: 140,
    fiber: 400,
    gas: 'He 20 L/min',
    focal: 'f160',
    pulseE: 22.0,
    peakKW: 5.5,
    pulseMs: 4.0,
    prf: 18,
    spotMM: 0.40,
    defocus: 0.0,
    travel: 9.0,
    penet: 2.4,
    beadW: 0.85,
    spatter: 'LOW',
  },
  {
    yr: 'SEAM · CONTOUR',
    regime: 'seam',
    path: 'contour',
    seamMM: 200,
    fiber: 400,
    gas: 'Ar 18 L/min',
    focal: 'f120',
    pulseE: 14.0,
    peakKW: 3.8,
    pulseMs: 3.5,
    prf: 22,
    spotMM: 0.45,
    defocus: 0.3,
    travel: 7.0,
    penet: 1.3,
    beadW: 0.95,
    spatter: 'LOW',
  },
  {
    yr: 'DOE · STITCH',
    regime: 'doe',
    path: 'stitch',
    seamMM: 120,
    fiber: 400,
    gas: 'Ar 15 L/min',
    focal: 'f160',
    pulseE: 16.0,
    peakKW: 4.0,
    pulseMs: 4.0,
    prf: 16,
    spotMM: 0.50,
    defocus: 0.6,
    travel: 6.0,
    penet: 1.0,
    beadW: 1.00,
    spatter: 'LOW',
  },
] satisfies readonly WeldProgram[]

export const LUT = (() => {
  const lut = new Uint8Array(256 * 3)
  type Stop = readonly [number, number, number, number]
  const stops: readonly Stop[] = [
    [0.00, 3, 2, 6],
    [0.14, 30, 8, 22],
    [0.30, 110, 20, 30],
    [0.46, 196, 50, 26],
    [0.60, 240, 108, 30],
    [0.74, 255, 168, 52],
    [0.86, 255, 214, 120],
    [0.95, 230, 244, 255],
    [1.00, 255, 255, 255],
  ]

  for (let i = 0; i < 256; i++) {
    const t = i / 255
    let a: Stop = stops[0]
    let b: Stop = stops[stops.length - 1]
    for (let s = 0; s < stops.length - 1; s++) {
      if (t >= stops[s][0] && t <= stops[s + 1][0]) {
        a = stops[s]
        b = stops[s + 1]
        break
      }
    }
    const span = b[0] - a[0] || 1
    const f = (t - a[0]) / span
    lut[i * 3] = (a[1] + (b[1] - a[1]) * f) | 0
    lut[i * 3 + 1] = (a[2] + (b[2] - a[2]) * f) | 0
    lut[i * 3 + 2] = (a[3] + (b[3] - a[3]) * f) | 0
  }

  return lut
})()
