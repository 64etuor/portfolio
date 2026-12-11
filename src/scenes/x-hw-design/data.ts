// 키오스크 HW — 부품 치수(m) · 조립 위치 · 분해 축 · 체결 나사 · 프로토 → 양산 수치(간트 p-kiosk-hw · p-kiosk-hw-mp).
// 정면 = +z. 헤드 부품의 좌표는 헤드 그룹 로컬.

export const BG = '#050708'

export type Vec3 = readonly [number, number, number]
export type PartKey = 'base' | 'column' | 'cover' | 'housing' | 'rear' | 'display' | 'glass' | 'camera'
export type BracketKey = 'b0' | 'b1' | 'b2' | 'b3' | 'b4' | 'b5'
export type OwnerKey = PartKey | BracketKey | 'frame'
/** keep: 양쪽 다 · drop: 프로토에만 · add: 양산에만 */
export type FastenerKind = 'keep' | 'drop' | 'add'

export type PartSpec = { size: Vec3; home: Vec3; ex: Vec3; delay: number; inHead: boolean }

/** 헤드(디스플레이 묶음) — 컬럼 위, 살짝 뒤로 기울어짐. */
export const HEAD = { home: [0, 1.26, 0.02] as Vec3, ex: [0, 0.42, 0] as Vec3, tilt: -0.08, delay: 0 }

export const PARTS: Record<PartKey, PartSpec> = {
  base: { size: [0.64, 0.05, 0.46], home: [0, 0.025, 0], ex: [0, 0, 0], delay: 0, inHead: false },
  column: { size: [0.24, 0.75, 0.14], home: [0, 0.425, -0.02], ex: [0, 0.08, 0], delay: 0.22, inHead: false },
  cover: { size: [0.22, 0.7, 0.012], home: [0, 0.425, 0.056], ex: [0, 0.08, 0.3], delay: 0.12, inHead: false },
  housing: { size: [0.6, 0.92, 0.07], home: [0, 0, -0.035], ex: [0, 0, 0], delay: 0, inHead: true },
  rear: { size: [0.36, 0.46, 0.01], home: [0, -0.08, -0.075], ex: [0, 0, -0.34], delay: 0.18, inHead: true },
  display: { size: [0.54, 0.8, 0.02], home: [0, -0.03, -0.022], ex: [0, 0, 0.42], delay: 0.1, inHead: true },
  glass: { size: [0.588, 0.908, 0.006], home: [0, 0, 0.003], ex: [0, 0, 0.62], delay: 0.02, inHead: true },
  camera: { size: [0.14, 0.045, 0.03], home: [0, 0.405, -0.02], ex: [0, 0.1, 0.52], delay: 0.06, inHead: true },
}

/** 프로토 브래킷 6개(디스플레이 4 · 넥 2) — 양산에서 일체형 프레임 하나로 합쳐진다. */
export const BRACKETS: { key: BracketKey; home: Vec3; ex: Vec3 }[] = [
  { key: 'b0', home: [-0.19, 0.26, -0.045], ex: [-0.06, 0.04, 0.22] },
  { key: 'b1', home: [0.19, 0.26, -0.045], ex: [0.06, 0.04, 0.22] },
  { key: 'b2', home: [-0.19, -0.26, -0.045], ex: [-0.06, -0.04, 0.22] },
  { key: 'b3', home: [0.19, -0.26, -0.045], ex: [0.06, -0.04, 0.22] },
  { key: 'b4', home: [-0.07, -0.43, -0.05], ex: [-0.1, -0.04, 0.22] },
  { key: 'b5', home: [0.07, -0.43, -0.05], ex: [0.1, -0.04, 0.22] },
]
export const BRACKET = { plate: [0.07, 0.07] as const, leg: 0.035, t: 0.004, delay: 0.14 }

/** 일체형 판금 프레임 — 판 + 좌/우/상 플랜지 + 하단 혀 → 받침(절곡 4). */
export const FRAME = {
  home: [0, -0.02, -0.045] as Vec3,
  ex: [0, 0, 0.22] as Vec3,
  delay: 0.14,
  plate: [0.44, 0.66] as const,
  flange: 0.03,
  top: 0.03,
  tongue: [0.16, 0.13] as const,
  foot: 0.07,
  t: 0.004,
}

export type FastenerSet = { owner: OwnerKey; axis: 'y' | 'z'; pts: { p: Vec3; kind: FastenerKind }[] }

const grid = (xs: number[], ys: number[], z: number, kind: (x: number, y: number) => FastenerKind) => xs.flatMap((x) => ys.map((y) => ({ p: [x, y, z] as Vec3, kind: kind(x, y) })))

// 프로토 46 = 베이스 4 + 컬럼 커버 6 + 후면 커버 8 + 카메라 4 + 브래킷 24 · 양산 18 = 유지 10 + 프레임 8
export const FASTENERS: FastenerSet[] = [
  { owner: 'base', axis: 'y', pts: grid([-0.17, 0.17], [-0.12, 0.08], 0, () => 'keep').map((f) => ({ ...f, p: [f.p[0], 0.026, f.p[1]] as Vec3 })) },
  { owner: 'cover', axis: 'z', pts: grid([-0.085, 0.085], [-0.3, 0, 0.3], 0.007, (_, y) => (y === 0 ? 'keep' : 'drop')) },
  { owner: 'rear', axis: 'z', pts: grid([-0.16, 0.16], [-0.21, -0.07, 0.07, 0.21], -0.006, (x, y) => (x * y < 0 && Math.abs(y) > 0.2 ? 'keep' : 'drop')) },
  { owner: 'camera', axis: 'z', pts: grid([-0.055, 0.055], [-0.012, 0.012], 0.016, (x, y) => (x * y > 0 ? 'keep' : 'drop')) },
  ...BRACKETS.map((b): FastenerSet => ({ owner: b.key, axis: 'z', pts: grid([-0.02, 0.02], [-0.02, 0.02], 0.003, () => 'drop') })),
  { owner: 'frame', axis: 'z', pts: grid([-0.19, 0.19], [-0.3, 0, 0.3], 0.003, () => 'add').concat(grid([-0.05, 0.05], [-0.4], 0.003, () => 'add')) },
]

/** 히어로 + 보조 수치: [프로토, 양산 목표]. 양산 설계는 진행 중 — 양산 쪽은 목표치. */
export const PART_COUNT = [23, 14] as const
export const METRICS = [
  [46, 18],
  [38, 17],
  [100, 78],
] as const

/** 외형 치수(mm) — 조립 상태에서만 표시. */
export const DIMS = { h: 1720, w: 600, d: 460 }

/** 콜아웃 앵커: 소유 부품 로컬 오프셋. copy.callouts 와 같은 순서. */
export const CALLOUTS: { owner: OwnerKey; at: Vec3 }[] = [
  { owner: 'camera', at: [0.09, 0.01, 0] },
  { owner: 'display', at: [0.28, 0.24, 0] },
  { owner: 'frame', at: [0.24, -0.14, 0] },
  { owner: 'rear', at: [0.19, -0.2, 0] },
  { owner: 'cover', at: [0.12, 0.22, 0] },
  { owner: 'base', at: [0.33, 0, 0.12] },
]
