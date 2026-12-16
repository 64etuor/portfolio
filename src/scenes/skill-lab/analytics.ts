// 분포의 적층 단면, 측정 레코드 검증 게이트, 오류 시계열과 비용 다이얼.
import type { Director } from './build'
import { amber, blue, ink, mint, red, steel } from './data'
import { capability } from './model'
import { easeInOutCubic as ease, seg } from '../_host/three/helpers'

const distribution: Director = ({ T, group, box, line, tag, orb }, words) => {
  const base = group()
  const cols = 121,
    rows = 31
  const vertices = new Float32Array(cols * rows * 3),
    colors = new Float32Array(vertices.length)
  const geometry = new T.BufferGeometry()
  const coords = new T.BufferAttribute(vertices, 3),
    tints = new T.BufferAttribute(colors, 3)
  geometry.setAttribute('position', coords)
  geometry.setAttribute('color', tints)
  const indices: number[] = []
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const k = j * cols + i
      indices.push(k, k + cols, k + 1, k + 1, k + cols, k + cols + 1)
    }
  geometry.setIndex(indices)
  const field = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false }))
  field.frustumCulled = false
  base.add(field)
  const contours = Array.from({ length: 11 }, (_, i) => {
    const g = new T.BufferGeometry()
    const points = new T.BufferAttribute(new Float32Array(cols * 3), 3)
    g.setAttribute('position', points)
    const curve = new T.Line(g, new T.LineBasicMaterial({ color: i === 5 ? 0xfafffe : mint, transparent: true, opacity: i === 5 ? 1 : 0.68 }))
    curve.frustumCulled = false
    base.add(curve)
    return points
  })
  for (const side of [-1, 1]) {
    const x = 3 * side
    box(base, [x, 1.35, 0], [0.016, 2.7, 4.4], amber, 1, 0, 0.1)
    for (const z of [-2.2, 2.2]) box(base, [x, 1.35, z], [0.016, 2.7, 0.016], amber, 2, 0)
    for (const y of [0, 2.7]) box(base, [x, y, 0], [0.018, 0.018, 4.4], amber, 2, 0)
    tag(base, [x, 2.96, -2.2], side < 0 ? 'LSL 9.50' : 'USL 10.50', amber)
  }
  for (let i = 0; i <= 40; i++) {
    const x = -4.8 + 0.24 * i
    box(base, [x, -0.03, 2.35], [0.014, 0.018, i % 5 ? 0.12 : 0.23], steel, 1, 0)
    if (i % 10 === 0) tag(base, [x, -0.19, 2.58], (10 + x / 6).toFixed(1), 0xabc7dd, 0.26)
  }
  const probe = orb(base, [0, 0, 0], 0.09, 0xffffff, 6)
  const meanLine = box(base, [0, 0, 0], [0.016, 1, 0.016], mint, 3, 0)
  const low = new T.Color(0x073e69),
    peak = new T.Color(mint),
    hot = new T.Color(amber),
    color = new T.Color()
  const history = capability(0),
    final = capability(2)
  line(
    base,
    [
      [-4.82, 0, 2.26],
      [4.82, 0, 2.26],
    ],
    blue,
  )
  const scatter = Array.from({ length: 68 }, (_, i) => orb(base, [0, 0, 0], 0.029, i % 6 === 0 ? amber : mint, 2))
  return ({ a, b, t }) => {
    const mean = history.mean - 0.25 * a,
      sigma = history.sigma + (final.sigma - history.sigma) * b
    const cpk = Math.min(history.upper - mean, mean - history.lower) / (3 * sigma)
    const x0 = (mean - 10) * 6
    const density = (x: number, z: number) => 0.035 + (0.33 / sigma) * Math.exp(-0.5 * (((x - x0) / (sigma * 6)) ** 2 + (z / 1.37) ** 2))
    for (let i = 0; i < cols; i++) {
      const x = (i / 120 - 0.5) * 9.6
      for (let j = 0; j < rows; j++) {
        const z = (j / 30 - 0.5) * 4.4,
          y = density(x, z),
          k = j * cols + i
        coords.setXYZ(k, x, y, z)
        color
          .copy(low)
          .lerp(Math.abs(x) > 3 ? hot : peak, Math.min(1, y / 2.3 + 0.14))
          .multiplyScalar(0.55 + y * 0.18)
        tints.setXYZ(k, color.r, color.g, color.b)
        if (j % 3 === 0) contours[j / 3].setXYZ(i, x, y + 0.01, z)
      }
    }
    coords.needsUpdate = tints.needsUpdate = true
    contours.forEach((attr) => {
      attr.needsUpdate = true
    })
    const h = density(x0, 0)
    probe.position.set(x0, h, 0)
    meanLine.position.set(x0, h / 2, 0)
    meanLine.scale.y = h
    scatter.forEach((m, i) => {
      const x = x0 + sigma * 6 * (Math.sin(9 * i) + Math.cos(i * 3.74)) * 1.15,
        z = 1.96 * Math.sin(i * 13.25)
      m.position.set(x, density(x, z) + 0.035 + 0.04 * Math.sin((t * Math.PI) / 2 + i), z)
    })
    return 'Cpk  ' + cpk.toFixed(2) + '    ' + words[0] + ' ' + mean.toFixed(2) + '    σ ' + sigma.toFixed(2)
  }
}

const validation: Director = ({ group, box, cylinder, tag, plate, orb }, w) => {
  const root = group()
  plate(root, 9.5, 4.7)
  for (let i = 0; i < 33; i++) {
    const roller = cylinder(root, [-4.35 + 0.27 * i, 0.24, 0], 0.12, 1.42, steel)
    roller.rotation.x = Math.PI / 2
  }
  for (const z of [-0.83, 0.83]) {
    box(root, [0, 0.23, z], [9, 0.26, 0.12], ink)
    box(root, [0, 0.38, z], [9, 0.02, 0.048], blue, 1.4)
    box(root, [-0.55, 1.23, z], [0.42, 2, 0.27], steel)
    box(root, [-0.55, 1.36, z], [0.52, 0.67, 0.31], ink)
  }
  box(root, [-0.55, 2.26, 0], [0.63, 0.39, 2.23], ink)
  box(root, [-0.55, 2.07, 0], [0.29, 0.045, 1.65], mint, 3)
  const beam = box(root, [-0.55, 1.21, 0], [0.024, 1.72, 1.63], mint, 1, 0, 0.32)
  const rows = ['041', '041', '042', '043']
  const records = rows.map((sn, i) => {
    const g = group(root)
    box(g, [0, 0.59, 0], [1.24, 0.44, 1.12], 0x233342)
    for (let j = 0; j < 19; j++) box(g, [-0.49 + 0.055 * j, 0.819, 0], [j % 3 === 1 ? 0.042 : 0.019, 0.014, 0.73], 0xc7dfdf, 1, 0)
    const light = box(g, [0, 0.59, 0.568], [1.11, 0.07, 0.025], mint, 2)
    tag(g, [0, 1.17, 0], 'SN ' + sn, 0xe1efff, 0.26)
    const reason = tag(g, [0, 1.56, 0], i === 1 ? w[2] : w[3], red, 0.3)
    return { g, light, reason }
  })
  const accepted = records[0].light.material
  const rejected = orb(root, [0, 0.35, 1.9], 0.06, red).material
  tag(root, [3.44, 2.12, 0], 'SQL / PASS', mint)
  box(root, [1.32, 0.08, 1.64], [3.38, 0.15, 1.29], ink)
  tag(root, [1.4, 0.17, 2.31], 'QUARANTINE', red, 0.28)
  return ({ t, reset, step }) => {
    beam.position.x = -0.55 + 0.18 * Math.sin(t * Math.PI * 2)
    records.forEach(({ g, light, reason }, i) => {
      const u = seg(t, i * 1.32, i * 1.32 + 5.3)
      const start = -1.55 - i * 1.47,
        valid = i === 0 || i === 3
      const end = valid ? 3.72 - i * 0.54 : 3.8 - i * 1.63
      const scan = seg(u, 0, 0.47),
        out = ease(seg(u, 0.47, 1))
      g.position.x = start + reset * ((-0.55 - start) * scan + (end + 0.55) * out)
      g.position.z = valid ? 0 : 1.58 * ease(seg(u, 0.47, 0.71)) * reset
      g.position.y = valid ? 0 : 0.42 * Math.sin(Math.PI * ease(seg(u, 0.47, 0.71))) - 0.21 * out
      g.visible = g.position.x > -4.42
      reason.visible = !valid && out > 0.12 && reset > 0.8
      light.material = reason.visible ? rejected : accepted
    })
    return ['04  /  INPUT', '02  /  REJECT', w[4] + '   02 / 04'][step]
  }
}

const observability: Director = ({ group, box, plate, ring, orb, tag }, w) => {
  const root = group()
  plate(root, 9.7, 4.6)
  const tower = group(root, [3.25, 0, 0])
  for (let j = 0; j < 60; j++) {
    const theta = (j * Math.PI) / 30
    const tick = box(tower, [Math.sin(theta) * 1.25, 0.15, -Math.cos(theta) * 1.25], [0.049, 0.12, 0.21], j < 43 ? mint : steel, j < 43 ? 1.15 : 0, 0.01)
    tick.rotation.y = -theta
  }
  ring(tower, [0, 0.12, 0], 0.98, blue)
  tag(tower, [0, 0.65, 0], '72%', mint, 0.62)
  tag(tower, [0, 1.19, 0], w[1], 0xbbdfff)
  const bars = Array.from({ length: 4 }, (_, j) =>
    Array.from({ length: 58 }, (_, i) => {
      const x = -4.4 + i * 0.105,
        z = 1.47 - j * 0.95
      const post = box(root, [x, 0, z], [0.077, 1, 0.42], j === 0 ? 0x0c746d : 0x155590, 0.6, 0)
      const tip = box(root, [x, 0, z], [0.08, 0.027, 0.44], j === 0 ? mint : blue, 1, 0)
      return { post, tip }
    }),
  )
  const alarm = orb(root, [-0.4, 0, 1.5], 0.106, red, 4)
  const alert = tag(root, [-0.4, 3.25, 1.5], '502 · DB timeout', red)
  const scan = box(root, [0, 1.5, 0], [0.012, 3, 3.7], blue, 1, 0, 0.21)
  return ({ a, b, t }) => {
    bars.forEach((row, j) =>
      row.forEach(({ post, tip }, i) => {
        const x = (i + Math.floor(t * 3)) % 58
        const h = 0.13 + 0.14 * (1 + Math.sin(x * 37 + j * 4.6)) + 0.17 * j + Math.exp(-(((i - 38) / 4) ** 2)) * a * (j === 0 ? 2.26 : 0.38)
        post.scale.y = h
        post.position.y = h / 2
        tip.position.y = h
      }),
    )
    alarm.position.y = bars[0][38].tip.position.y + 0.11
    alert.visible = b > 0.2
    scan.position.x = -4.4 + (t % 4) * 1.52
    return w[0] + '   ' + (0.2 + a * 5).toFixed(1) + '%    /    ' + (b > 0.5 ? '502  DB timeout' : a > 0.4 ? '502  GET /jobs' : '200  GET /jobs')
  }
}
export const analytics = { 'data-validation': validation, capability: distribution, observability }
