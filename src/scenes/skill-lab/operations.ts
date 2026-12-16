// 설비는 구동축 방향으로 분해한다. 작업 배치는 공정별 숙련자 수와 필요 인원을 대조한다.
import type { Director } from './build'
import { amber, blue, ink, mint, red, steel, type Point } from './data'

const motor: Director = (k, w) => {
  const { group, box, cylinder, ring, orb, tag, line, plate } = k
  const base = group()
  plate(base, 9.8, 3.8)
  for (const side of [-1, 1]) {
    box(base, [-0.91, 0.16, side * 0.92], [4.32, 0.25, 0.45], steel)
    for (const x of [-2.77, 0.96]) k.bolt(base, x, 0.32, side * 0.92)
    box(base, [-1, 0.47, side * 0.8], [3.52, 0.48, 0.29], ink)
  }
  const axis = group(base, [-1.02, 1.59, 0])
  axis.rotation.z = -Math.PI / 2
  cylinder(axis, [0, 0, 0], 1.12, 3.48, 0x27435e)
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16
    const fin = box(axis, [1.16 * Math.sin(a), 0, 1.16 * Math.cos(a)], [0.071, 3.25, 0.25], 0x406480)
    fin.rotation.y = a
  }
  box(base, [-1, 2.94, 0], [1.24, 0.38, 1.14], ink)
  box(base, [-1, 3.15, 0], [1.34, 0.088, 1.18], steel)
  for (const d of [-1, 1]) {
    cylinder(axis, [0, d * 1.72, 0], 1.31, 0.19, steel)
    ring(axis, [0, d * 1.83, 0], 1.13, blue, 0.023)
    for (let j = 0; j < 8; j++) k.bolt(axis, Math.sin((j * Math.PI) / 4) * 1.09, d * 1.87, Math.cos((j * Math.PI) / 4) * 1.09)
  }
  cylinder(axis, [0, -2.04, 0], 1.12, 0.41, ink)
  const shaft = group(axis)
  cylinder(shaft, [0, 2.98, 0], 0.264, 2.39, 0xbcc8cb)
  box(shaft, [0.244, 3.74, 0], [0.084, 0.62, 0.09], ink)
  const bearing = group(axis)
  ring(bearing, [0, 0, 0], 0.87, steel, 0.105, 0)
  ring(bearing, [0, 0, 0], 0.377, steel, 0.115, 0)
  const balls = group(bearing)
  for (let i = 0; i < 12; i++) orb(balls, [0.625 * Math.sin((i * Math.PI) / 6), 0, 0.625 * Math.cos((i * Math.PI) / 6)], 0.144, 0xbed6df, 0)
  const cap = group(axis)
  cylinder(cap, [0, 0, 0], 1.07, 0.24, 0x526a7f)
  cylinder(cap, [0, 0.19, 0], 0.59, 0.22, steel)
  ring(cap, [0, 0.3, 0], 0.32, ink, 0.06, 0)
  for (let j = 0; j < 8; j++) k.bolt(cap, 0.86 * Math.sin((j * Math.PI) / 4), 0.137, 0.86 * Math.cos((j * Math.PI) / 4))
  const warning = ring(bearing, [0, 0, 0], 1.04, red, 0.025)
  const vibration = group(base, [-1.13, 1.29, 1.49])
  const signal: Point[] = Array.from({ length: 120 }, (_, i) => [-1.61 + i * 0.027, Math.sin(i * 0.69) * 0.32 * (0.38 + 0.62 * Math.cos(i * 0.19) ** 2), 0])
  line(vibration, signal, amber, 0.015, 1.7)
  const state = tag(base, [2.28, 3.23, 0], w[1], amber, 0.34)
  const ok = tag(base, [2.28, 3.23, 0], w[2], mint, 0.34)
  return ({ a, b, t, step }) => {
    const open = a - b
    cap.position.y = 2.67 + 2.39 * open
    bearing.position.y = 2.15 + 1.13 * open
    bearing.rotation.y = (-Math.PI / 3) * (Math.min(t, 3) + Math.max(0, t - 9))
    shaft.rotation.y = Math.PI * (Math.min(t, 3) + Math.max(0, t - 9))
    warning.visible = state.visible = step === 1
    ok.visible = step === 2
    vibration.scale.y = 1.05 + open * 0.67 - 0.86 * b
    vibration.position.x = -1.13 + 0.063 * Math.sin(t * 2 * Math.PI)
    return [w[0] + '   /   PM', w[1] + '    6.8 mm/s', w[2] + '    1.2 mm/s'][step]
  }
}

const team: Director = (k, w) => {
  const root = k.group()
  k.plate(root, 10.1, 5.29)
  const staff = [0, 1, 2, 3].map((n) => {
    const g = k.group(root)
    k.cylinder(g, [0, 0.12, 0], 0.37, 0.15, ink)
    k.ring(g, [0, 0.205, 0], 0.33, n === 1 ? amber : mint)
    k.contact(g, 0, 0, 1.14, 0.91)
    const vest = n === 1 ? amber : blue
    for (const d of [-1, 1]) {
      k.box(g, [d * 0.095, 0.38, 0], [0.14, 0.37, 0.18], 0x274057)
      k.box(g, [d * 0.095, 0.245, -0.045], [0.15, 0.088, 0.26], ink)
      k.box(g, [d * 0.237, 0.675, -0.06], [0.127, 0.31, 0.154], vest).rotation.x = 0.4
      k.orb(g, [d * 0.237, 0.552, -0.133], 0.072, 0xf4d6a2, 0)
    }
    k.box(g, [0, 0.666, 0], [0.395, 0.361, 0.251], vest, 0, 0.08)
    k.box(g, [0, 0.68, 0.132], [0.375, 0.058, 0.013], 0xe7f5ff, 1)
    k.box(g, [0, 0.52, 0.105], [0.36, 0.055, 0.045], ink)

    k.orb(g, [0, 0.94, 0], 0.21, 0xe0eff8, 0)
    k.orb(g, [0, 1.06, 0], 0.217, 0xffba36, 0).scale.y = 0.58
    k.cylinder(g, [0, 1.07, 0], 0.255, 0.072, 0xffb52b)
    k.tag(g, [0, 1.45, 0], '0' + (n + 1), n === 1 ? amber : mint, 0.27)
    return g
  })
  const stations = w.slice(0, 3).map((name, i) => {
    const g = k.group(root, [(i - 1) * 3.06, 0, -0.77])
    k.box(g, [0, 0.6, 0], [2.68, 1.15, 1.3], ink)
    k.box(g, [0, 1.21, 0], [2.88, 0.15, 1.47], steel)
    for (const d of [-1, 1]) k.box(g, [d * 1.28, 1.91, -0.55], [0.089, 1.6, 0.09], steel)
    k.box(g, [0, 2.71, -0.55], [2.72, 0.125, 0.17], 0xafe4ff, 1.38)
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.73
      k.box(g, [x, 1.39, 0], [0.62, 0.16, 0.74], 0x394d58)
      if (i === 0) for (let n = 0; n < 3; n++) k.cylinder(g, [x + (n - 1) * 0.172, 1.68, 0], 0.075, 0.48, steel)
      if (i === 2) {
        const height = j === 0 ? 0.41 : 0.65
        k.box(g, [x, 1.48 + height / 2, 0], [0.58, height, 0.61], 0xbb803d)
        k.box(g, [x, 1.49 + height, 0], [0.12, 0.018, 0.62], 0xe7c288)
        k.box(g, [x, 1.48 + height / 2, 0.31], [0.34, 0.17, 0.01], 0xf3e3c8)
      }
    }
    if (i === 1) {
      k.box(g, [0, 2.39, -0.05], [0.57, 0.38, 0.53], steel)
      k.cylinder(g, [0, 2.12, -0.05], 0.19, 0.21, ink)
      k.ring(g, [0, 2.02, -0.05], 0.18, mint)
      k.box(g, [0, 1.72, -0.05], [0.25, 0.58, 0.28], mint, 0.96, 0, 0.21)
    }
    k.tag(g, [0, 3.19, -0.56], name, blue, 0.36)
    const lamp = k.box(g, [0, 1.04, 0.665], [2.52, 0.063, 0.032], mint, 2.22)
    return lamp
  })
  staff[0].position.set(-3.3, 0, 0.92)
  staff[2].position.set(0.43, 0, 1.02)
  staff[3].position.set(3.08, 0, 0.92)
  const path = k.line(
    root,
    [
      [-2.51, 0.05, 1.09],
      [-1.69, 0.065, 1.87],
      [-0.5, 0.05, 1.05],
    ],
    amber,
    0.017,
    1.9,
  )
  const coach = k.tag(root, [0, 2.18, 0.44], w[3], amber, 0.36)
  const verified = k.tag(root, [0, 2.18, 0.44], w[4], mint, 0.36)
  return ({ a, step }) => {
    path.curve.getPoint(a, staff[1].position)
    stations[1].material = k.material(step === 2 ? mint : red, 2.12)
    coach.visible = step === 1
    verified.visible = step === 2
    return [w[1] + '    1 / 2', w[3] + '   02 + 03', w[4] + '   2 / 2'][step]
  }
}
export const operations = { maintenance: motor, 'team-allocation': team }
