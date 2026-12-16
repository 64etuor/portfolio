// 인프라와 설비 통신. 실제 전송 경로를 따라 패킷이 이동하며 상태 변화가 랙과 경로에 반영된다.
import type { Object3D } from 'three'
import type { Director, Studio } from './build'
import { amber, blue, ink, mint, red, steel, type Point } from './data'

function rack(k: Studio, parent: Object3D, pos: Point, n: number, color = mint) {
  const { group, box, bolt } = k
  k.contact(parent, pos[0], pos[2], 2.65, 2.23)
  const g = group(parent, pos)
  box(g, [0, 0.1, 0], [1.53, 0.19, 1.44], steel)
  for (let i = 0; i < n; i++) {
    const y = 0.42 + i * 0.38
    box(g, [0, y, 0], [1.44, 0.35, 1.28], i % 2 ? ink : 0x253646)
    box(g, [0, y, 0.652], [1.32, 0.26, 0.055], 0x060b10)
    for (let j = 0; j < 7; j++) box(g, [-0.51 + j * 0.103, y, 0.686], [0.049, 0.17, 0.019], steel)
    for (let j = 0; j < 3; j++) box(g, [0.31 + j * 0.12, y, 0.697], [0.064, 0.052, 0.02], j === 1 ? amber : color, 2)
  }
  const y = n * 0.38 + 0.26
  box(g, [0, y, 0], [1.52, 0.085, 1.39], color, 1.6)
  box(g, [0, y + 0.07, 0], [1.5, 0.09, 1.35], ink)
  for (const x of [-0.57, 0.57]) bolt(g, x, y + 0.12, 0.48)
  return g
}
function store(k: Studio, parent: Object3D, pos: Point) {
  const { group, cylinder, ring } = k
  k.contact(parent, pos[0], pos[2], 2.65, 2.23)
  const g = group(parent, pos)
  for (let i = 0; i < 4; i++) {
    cylinder(g, [0, 0.26 + i * 0.44, 0], 0.87, 0.41, ink)
    ring(g, [0, 0.445 + i * 0.44, 0], 0.869, amber, 0.022)
  }
  cylinder(g, [0, 1.85, 0], 0.76, 0.1, steel)
  ring(g, [0, 1.91, 0], 0.56, amber)
  return g
}

const cloud: Director = (k, w) => {
  const { group, plate, cable, tag, cylinder, ring, orb } = k
  const site = group()
  plate(site, 9.8, 5.2, blue)
  const positions: Point[] = [
    [-3.66, 0, 1],
    [-1.54, 0, 0],
    [0.65, 0, -1.36],
    [0.65, 0, 1.36],
    [3.49, 0, -0.14],
  ]
  const packet = group(site, positions[0])
  cylinder(packet, [0, 0.26, 0], 0.62, 0.46, ink)
  orb(packet, [0, 1, 0], 0.32, blue, 2)
  const gateway = group(site, positions[1])
  cylinder(gateway, [0, 0.62, 0], 0.49, 1.22, steel, 0, 6)
  const rings = [0.2, 0.6, 1].map((y) => ring(gateway, [0, y, 0], 0.62, mint, 0.025))
  for (const i of [2, 3]) rack(k, site, positions[i], i === 2 ? 4 : 3)
  store(k, site, positions[4])
  const stages = [group(site), group(site), group(site)]
  for (const [i, j, n] of [
    [0, 1, 0],
    [1, 2, 1],
    [1, 3, 1],
    [2, 4, 2],
    [3, 4, 2],
  ]) {
    const [x, , z] = positions[i],
      [u, , v] = positions[j]
    cable(
      stages[n],
      [
        [x, 1.24, z],
        [(x + u) * 0.5, 1.64, (z + v) * 0.5],
        [u, 1.24, v],
      ],
      n === 2 ? amber : mint,
      j * 0.12,
    )
  }
  positions.forEach(([x, , z], i) => tag(site, [x, [1.72, 1.9, 2.3, 2.04, 2.45][i], z], [w[0], 'ALB', 'ECS · A', 'ECS · B', 'RDS'][i], i === 4 ? amber : mint))
  return ({ step, t }) => {
    rings.forEach((r, i) => (r.position.y = 0.7 + 0.5 * Math.sin(t * Math.PI + i * 2.09)))
    stages.forEach((g, i) => (g.visible = i <= step))
    return ['HTTPS   →   ALB', 'ALB   →   ECS × 2', 'ECS   →   RDS'][step]
  }
}
const failover: Director = (k, w) => {
  const { group, plate, tag, cable, ring, cylinder, box, material } = k
  const site = group()
  plate(site, 9.8, 5.3)
  cylinder(site, [0, 0.41, 1.3], 0.68, 0.82, ink)
  ring(site, [0, 0.84, 1.3], 0.53, mint)
  tag(site, [0, 1.33, 1.3], 'ALB')
  const zones = [-1, 1].map((d, i) => {
    const x = d * 2.6
    const region = group(site, [x, 0.52, -0.51])
    plate(region, 3.75, 3.12, blue)
    const machines = group(region)
    for (const j of [-1, 1]) rack(k, machines, [j * 0.85, 0, 0], 4, blue)
    const alarm = box(region, [0, 1, 0], [3.56, 2.02, 2.95], red, 1, 0, 0.18)
    alarm.visible = false
    const path = group(site)
    cable(
      path,
      [
        [0, 0.8, 1.3],
        [d * 1.16, 1.15, 1.6],
        [x, 0.91, 1.54],
        [x, 0.68, 0.25],
      ],
      mint,
    )
    const lamp = box(region, [0, 0.08, 1.4], [3.31, 0.073, 0.056], mint, 2)
    const status = tag(region, [0, 2.56, 0], i ? 'AZ-B' : 'AZ-A', blue, 0.41)
    return { path, alarm, lamp, status, machines }
  })
  const fail = tag(site, [-2.6, 3.08, -0.51], w[1], red, 0.4)
  const overflow = group(site)
  cable(
    overflow,
    [
      [0, 0.6, 1.31],
      [1, 0.45, 2],
      [2.94, 0.49, 1.8],
      [2.9, 0.67, 0.25],
    ],
    amber,
    0.5,
  )
  return ({ a, b, step }) => {
    const lost = a - b,
      down = lost > 0.48
    const z = zones[0]
    z.alarm.visible = fail.visible = overflow.visible = down
    z.machines.scale.y = 1 - 0.38 * lost
    z.path.visible = z.status.visible = !down
    z.lamp.material = material(down ? red : mint, 2)
    return w[step] + '    ' + (down ? '0 : 100' : '50 : 50')
  }
}
const terraform: Director = (k, w) => {
  const { group, plate, tag, box, cable } = k
  const root = group()
  plate(root, 9.72, 4.8)
  const stack = group(root, [-3.42, 0, 0])
  for (let i = 0; i < 3; i++) {
    const layer = box(stack, [0, 0.49 + i * 0.55, 0], [1.49, 0.28, 1.49], 0x805cd5, 0, 0.09)
    layer.rotation.y = Math.PI / 4
    box(stack, [0, 0.34 + i * 0.55, 0], [1.39, 0.035, 1.39], 0xaf8dff, 2).rotation.y = Math.PI / 4
  }
  tag(stack, [0, 2.37, 0], 'module.ecs', 0xcdaaff)
  const groups = [1, 3].map((n, i) => {
    const z = i ? -1.12 : 1.1
    const deck = group(root, [1.31, 0.48, z])
    plate(deck, 6.05, 2.04)
    const instances = Array.from({ length: n }, (_, j) => rack(k, deck, [-1.9 + j * 1.84, 0, 0], 3, i ? mint : blue))
    tag(deck, [1.86, i ? 2.25 : 0.52, 0], w[i] + ' × ' + n, i ? mint : blue, 0.35)
    cable(
      root,
      [
        [-3.46, 0.43, 0],
        [-2.44, 0.13, z],
        [-1.28, 0.56, z],
      ],
      i ? mint : blue,
    )
    return instances
  })
  return ({ a, b, step, turn }) => {
    stack.rotation.y = turn * 0.38
    groups.flat().forEach((g, i) => {
      g.scale.y = 0.02 + 0.4 * a + 0.58 * b
      g.position.y = (1 - b) * a * (0.4 + i * 0.24)
    })
    return ['main.tf', 'plan   +4   ~0   –0', 'apply   4 / 4'][step]
  }
}
const api: Director = (k, w) => {
  const { group, plate, cylinder, ring, tag, cable, box, orb } = k
  const root = group()
  plate(root, 9.4, 4.3)
  const sensor = group(root, [-3.27, 0, 0])
  for (let i = 0; i < 9; i++) cylinder(sensor, [0, 0.15 + i * 0.125, 0], i % 2 ? 0.49 : 0.64, 0.12, steel)
  cylinder(sensor, [0, 1.34, 0], 0.79, 0.46, amber, 0, 8)
  cylinder(sensor, [0, 2, 0], 0.26, 0.94, steel)
  const led = orb(sensor, [0, 2.53, 0], 0.14, mint)
  const gates = Array.from({ length: 4 }, (_, i) => {
    const gate = ring(root, [-1.06 + 0.65 * i, 1.17, 0], 0.88, blue, 0.037)
    gate.rotation.set(0, Math.PI / 2, 0)
    box(root, [gate.position.x, 0.14, 0], [0.18, 0.28, 1.32], steel)
    return gate
  })
  store(k, root, [3.25, 0, 0])
  cable(
    root,
    [
      [-3.22, 2.55, 0],
      [-2.07, 1.34, 0],
      [0, 1.17, 0],
      [1.95, 1.32, 0],
      [3.26, 1.89, 0],
    ],
    mint,
  )
  ;[-3.27, 0, 3.25].forEach((x, i) => tag(root, [x, i === 0 ? 3.01 : 2.69, 0], w[i], i === 2 ? amber : mint))
  return ({ t, step }) => {
    led.scale.setScalar(0.95 + 0.23 * Math.sin(Math.PI * t * 2))
    gates.forEach((g, i) => g.scale.setScalar(1 + 0.11 * Math.sin(Math.PI * t - i)))
    return ['OPC UA   /   23.6 °C', 'POST   /readings', '201   /   SN–041'][step]
  }
}
export const systems = { 'api-flow': api, 'cloud-layout': cloud, 'infra-code': terraform, failover }
