// 지그의 기준 핀과 보어, 회전 클램프, 탐침은 독립 축을 갖는다. 커넥터는 들어 올린 뒤 회전한다.
import { amber, blue, ink, mint, red, steel } from './data'
import type { Director } from './build'

const fixture: Director = ({ T, contact, group, plate, box, cylinder, ring, tag, bolt, material, line }, words) => {
  const base = group()
  plate(base, 8.5, 5.5)
  for (let j = -2; j <= 2; j++) {
    box(base, [0, 0.02, j], [8.03, 0.064, 0.14], 0x02070e)
    box(base, [0, 0.06, j + 0.09], [8, 0.016, 0.018], steel)
  }
  contact(base, 0, 0, 6.4, 4.35, 0.08)
  const part = group(base)
  const shape = new T.Shape()
  const contour = [
    [-2.25, -1.06],
    [-1.9, -1.4],
    [1.9, -1.4],
    [2.25, -1.06],
    [2.25, 1.06],
    [1.9, 1.4],
    [-1.9, 1.4],
    [-2.25, 1.06],
  ]
  contour.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.closePath()
  for (const [x, y, r] of [
    [0, 0, 0.66],
    [-1.63, 0, 0.194],
    [1.63, 0, 0.194],
    [-0.94, 0.83, 0.13],
    [0.94, 0.83, 0.13],
    [-0.94, -0.83, 0.13],
    [0.94, -0.83, 0.13],
  ]) {
    const hole = new T.Path()
    hole.absarc(x, y, r, 0, Math.PI * 2, true)
    shape.holes.push(hole)
    ring(part, [x, 0.38, -y], r + 0.019, 0xc2e9fd, 0.015, 0.75)
  }
  const block = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: 0.34, bevelSize: 0.016, bevelThickness: 0.023, bevelSegments: 2, curveSegments: 32 }), material(0x8bacc2))
  block.rotation.x = -Math.PI / 2
  part.add(block)
  for (let j = 0; j < 14; j++) box(part, [-1.04 + 0.16 * j, 0.18, 1.401], [0.053, 0.21, 0.02], ink)
  const clamps = [-1, 1].map((d) => {
    const x = d * 1.63
    cylinder(base, [x, 0.33, 0], 0.38, 0.5, steel)
    cylinder(base, [x, 0.81, 0], 0.167, 0.94, amber)
    ring(base, [x, 1.27, 0], 0.145, amber)
    for (const z of [-1, 1]) {
      cylinder(base, [x, 0.32, z], 0.21, 0.5, ink)
      cylinder(base, [x, 0.55, z], 0.225, 0.05, 0xa2b1bf)
    }
    for (const z of [-1.55, 1.55]) {
      box(base, [d * 3.36, 0.17, z], [1.08, 0.26, 0.72], steel)
      bolt(base, d * 3.66, 0.31, z)
      bolt(base, d * 3.11, 0.31, z)
    }
    const pivot = group(base, [d * 3.1, 0, 0.68])
    cylinder(pivot, [0, 0.52, 0], 0.47, 0.93, ink)
    for (let i = 0; i < 4; i++) ring(pivot, [0, 0.2 + i * 0.18, 0], 0.48, steel, 0.011, 0.8)
    cylinder(pivot, [0, 1, 0], 0.19, 1.18, steel)
    const lever = group(pivot)
    box(lever, [-d * 0.63, 0, 0], [1.83, 0.29, 0.49], 0xcf6528, 0, 0.08)
    cylinder(lever, [-d * 1.37, -0.19, 0], 0.17, 0.17, ink)
    bolt(lever, 0, 0.16, 0)
    return { lever, d }
  })
  const head = group(base)
  cylinder(head, [0, 0.95, 0], 0.31, 0.99, ink)
  cylinder(head, [0, 0.47, 0], 0.24, 0.15, steel)
  for (let i = 0; i < 5; i++) ring(head, [0, 0.78 + i * 0.11, 0], 0.31, i === 0 ? mint : steel, 0.019, i === 0 ? 3 : 0.6)
  cylinder(head, [0, 0.21, 0], 0.037, 0.43, amber)
  cylinder(head, [0, 0.012, 0], 0.068, 0.08, red)
  const halo = ring(base, [0, 1, 0], 0.71, mint, 0.024, 2.8)
  const guide = line(
    base,
    [
      [-1.63, 1.32, 0],
      [-2.2, 2, -0.4],
      [-3.4, 2, -0.4],
    ],
    amber,
    0.009,
  )
  tag(base, [-3.45, 2.27, -0.4], words[0], amber)
  tag(base, [3.35, 2.32, 0.68], words[2], blue)
  tag(head, [0.97, 0.7, 0], words[1], mint, 0.29)
  return ({ a, b, turn, step, t }) => {
    part.position.set(0, 0.6 + (1 - a) * 1.12, 0)
    guide.mesh.visible = a > 0.6
    clamps.forEach(({ lever, d }) => {
      lever.rotation.y = d * (1 - b) * 1.26
      lever.position.y = 1.49 - 0.25 * b
    })
    head.position.set(0.66 + turn * 0.13, 2.6 - 0.5 * a - 1.14 * b, 0)
    halo.visible = b > 0.5
    halo.scale.setScalar(1 + 0.04 * Math.sin(Math.PI * 2 * t))
    return ['Z +1.12   /   DATUM A', 'X 0.00   Y 0.00', 'Z 0.00   /   CHECK ✓'][step]
  }
}

const risk: Director = ({ group, plate, box, cylinder, bolt, tag, ring }, w) => {
  const board = group()
  plate(board, 8.4, 4.65)
  box(board, [0, 0.11, 0], [7.6, 0.2, 3.9], 0x104a45)
  for (const d of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const z = i * 0.34 - 1.4
      box(board, [d * 2.1, 0.219, z], [2.86, 0.014, 0.036], 0xc1a350)
      cylinder(board, [d * 3.47, 0.224, z], 0.084, 0.018, amber)
      if (i % 2 === 0) box(board, [d * 2.69, 0.33, z], [0.32, 0.21, 0.24], ink)
    }
    for (const z of [-1.67, 1.67]) bolt(board, d * 3.54, 0.22, z)
    box(board, [0, 0.51, d * 0.67], [3.94, 0.55, 0.12], steel)
  }
  box(board, [0, 0.28, 0], [4, 0.17, 1.29], ink)
  const plug = group(board)
  box(plug, [0, 0.38, 0], [3.76, 0.75, 1.12], 0xabc4d0)
  for (let i = 0; i < 8; i++) {
    const x = -1.54 + i * 0.44
    box(plug, [x, 0.768, 0], [0.32, 0.026, 0.76], ink)
    box(plug, [x, 0.78, 0], [0.12, 0.03, 0.56], amber)
    box(plug, [x, -0.22, 0], [0.12, 0.48, 0.18], 0xffc274)
    box(board, [x, 0.42, 0], [0.27, 0.09, 0.38], amber)
  }
  box(plug, [-1.64, 0.34, 0.581], [0.25, 0.61, 0.055], amber, 2)
  box(board, [-1.64, 0.54, 0.755], [0.25, 0.51, 0.051], amber, 2)
  const target = ring(board, [-1.64, 0.81, 0.74], 0.38, mint)
  const scan = box(board, [0, 1.53, 0], [0.025, 2.6, 2.2], mint, 1.1, 0, 0.3)
  const signs = [red, amber, mint].map((color, i) => tag(board, [0, 3.22, 0], w[i], color, 0.42))
  return ({ a, b, t, step }) => {
    plug.rotation.y = Math.PI * (1 - a)
    plug.position.y = 1.7 + 0.42 * Math.sin(a * Math.PI) - 0.85 * b
    signs.forEach((s, i) => (s.visible = i === step))
    target.visible = a > 0.8
    scan.position.x = 2.12 * Math.sin((t * Math.PI) / 2)
    return ['PFMEA   /   F–04   180°', 'Control Plan   /   F–04   0°', 'SOP   /   F–04   PASS'][step]
  }
}
export const factory = { fixture, 'process-risk': risk }
