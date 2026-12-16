// 모델별 예측 곡면과 검증점, 표본 분포, 가입 주차별 잔존율 및 검색 순위.
import type { Director } from './build'
import { amber, blue, ink, mint, red, steel, type Point } from './data'
import { easeInOutCubic as ease, seg } from '../_host/three/helpers'
import { models, cohorts, retention, ranks, searchMetrics } from './evidence'
import samples from './samples.json'

const classifier: Director = ({ T, group, box, orb, ring, tag, line }, w) => {
  const root = group(),
    n = samples.size
  const x = (u: number) => (u - 0.5) * 8.8,
    z = (v: number) => (0.5 - v) * 5.4
  const low = new T.Color(0x107eac),
    high = new T.Color(0x008c72),
    ridge = new T.Color(0xe2fdfc)
  const fields = models.map(({ field, predicted }, index) => {
    const layer = group(root)
    const vertices: number[] = [],
      colors: number[] = [],
      triangles: number[] = []
    const grid: Point[][] = []
    for (let j = 0; j < n; j++) {
      const row: Point[] = []
      for (let i = 0; i < n; i++) {
        const k = j * n + i,
          p = field[k]
        const pt: Point = [x(i / (n - 1)), 0.09 + 1.75 * p, z(j / (n - 1))]
        row.push(pt)
        vertices.push(...pt)
        const color = low
          .clone()
          .lerp(high, p)
          .lerp(ridge, Math.pow(1 - Math.abs(2 * p - 1), 2))
        colors.push(color.r, color.g, color.b)
        if (i < n - 1 && j < n - 1) triangles.push(k, k + 1, k + n, k + 1, k + n + 1, k + n)
      }
      grid.push(row)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setIndex(triangles)
    const mat = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false })
    layer.add(new T.Mesh(geo, mat))
    layer.add(new T.LineSegments(new T.WireframeGeometry(geo), new T.LineBasicMaterial({ color: 0x7ce2ec, transparent: true, opacity: 0.16 })))
    for (let j = 0; j < n; j += 4) line(layer, grid[j], j % 8 ? blue : mint, 0.008, 0.9)
    for (const [i, [u, v, truth]] of samples.points.entries()) {
      const p = field[Math.round(v * (n - 1)) * n + Math.round(u * (n - 1))]
      const missed = truth !== Number(predicted[i])
      const pos: Point = [x(u), 0.25 + 1.75 * p, z(v)]
      orb(layer, pos, missed ? 0.086 : 0.05, missed ? red : truth ? mint : blue, missed ? 3.1 : 1.9)
      if (missed) ring(layer, pos, 0.154, red, 0.012, 1.85)
    }
    const imp = models[index].importance
    tag(layer, [0.05, 2.64, -2.32], w[0] + '   X₁ ' + (imp * 100).toFixed(1) + '%  /  X₂ ' + ((1 - imp) * 100).toFixed(1) + '%', 0xe5f4ff, 0.37)
    return layer
  })
  for (const [label, xx, zz] of [
    ['X₁', 4.27, 2.94],
    ['X₂', -4.65, -2.63],
  ] as const)
    tag(root, [xx, 0.04, zz], label, 0x99cde6, 0.3)
  const sweep = box(root, [0, 1, 0], [0.014, 2.12, 5.48], mint, 1.3, 0, 0.32)
  return ({ step, t }) => {
    fields.forEach((g, i) => {
      g.visible = step === i
      g.scale.y = 0.68 + 0.32 * ease(seg(t % 4, 0, 0.8))
    })
    sweep.position.x = x((t % 4) / 4)
    return models[step].name + '   /   ' + w[1] + ' ' + (100 * models[step].accuracy).toFixed(1) + '%'
  }
}

const hypothesis: Director = ({ group, box, orb, tag, line, random }, w) => {
  const root = group()
  const bars = samples.histograms.map((hist, j) => {
    const color = j ? amber : mint,
      z = j ? -0.97 : 1.2
    const meanX = (samples.means[j] - 10.05) * 6.4
    const layer = group(root)
    const m = box(layer, [meanX, 1.45, z], [0.018, 3.17, 0.95], color, 1.75, 0, 0.62)
    tag(layer, [meanX, 3.32, z], (j ? 'B' : 'A') + '   μ ' + samples.means[j].toFixed(3), color, 0.34)
    const trace: Point[] = []
    const peaks = hist
      .map((count, i) => {
        const x = (i - 12.5) * 0.32
        const h = 0.045 + count * 0.173
        box(layer, [x, h / 2, z], [0.296, h, 0.78], color, 0.69, 0.012, 0.57)
        trace.push([x, h + 0.08, z])
        return Array.from({ length: count }, () => orb(layer, [x + (random() - 0.5) * 0.22, h + 0.16 + random() * 0.28, z + (random() - 0.5) * 0.68], 0.036, color, 2))
      })
      .flat()
    line(layer, trace, color, 0.019, 2.3)
    line(
      layer,
      [
        [-4.26, 0.01, z],
        [4.26, 0.01, z],
      ],
      color,
      0.013,
    )
    tag(layer, [-3.71, 0.48, z], (j ? 'B' : 'A') + '  n = ' + peaks.length, color, 0.31)
    return { m, layer, peaks }
  })
  const delta = tag(root, [2.87, 2.22, 0.25], 'Δμ   ' + (samples.means[1] - samples.means[0]).toFixed(3), amber, 0.42)
  return ({ t, a, b, step }) => {
    bars.forEach(({ m, layer, peaks }, i) => {
      layer.position.x = (i ? 1 : -1) * (1 - a) * 0.86
      m.visible = step > 0
      peaks.forEach((dot, k) => dot.scale.setScalar(0.3 + 0.7 * seg(t % 4, k * 0.015, k * 0.015 + 0.6)))
    })
    delta.visible = b > 0.2
    return [w[0] + '   64 + 64', w[1] + '   Δμ = ' + (samples.means[1] - samples.means[0]).toFixed(3), 'Welch t-test   /   p = ' + samples.p][step]
  }
}

const retentionMap: Director = ({ group, box, tag, plate, orb, line }, w) => {
  const root = group()
  plate(root, 10.1, 6.02)
  const x = (week: number) => -3.21 + week * 1.01,
    z = (row: number) => -2.14 + row * 0.645
  const tiles = cohorts.flatMap((counts, row) => {
    tag(root, [-4.36, 0.28, z(row)], 'C' + (row + 1), row === 1 ? amber : steel, 0.25)
    tag(root, [x(row), 2.45, -2.7], 'W' + row, 0xc3e3f1, 0.24)
    return counts.map((_, week) => {
      const rate = retention(row, week),
        color = row === 1 ? amber : rate > 0.6 ? mint : blue
      const tile = group(root, [x(week), 0, z(row)])
      box(tile, [0, 0.5, 0], [0.94, 1, 0.57], color, 0.64, 0.035, 0.63)
      box(tile, [0, 1, 0], [0.94, 0.027, 0.57], color, 1.36)
      const label = row === 1 ? tag(root, [x(week), 0, z(row)], Math.round(rate * 100) + '%', amber, 0.26) : null
      return { row, week, rate, tile, label }
    })
  })
  for (let row = 0; row < 8; row++) for (let week = 8 - row; week < 8; week++) box(root, [x(week), 0.012, z(row)], [0.92, 0.016, 0.54], steel, 0.3, 0, 0.42)
  const trace = group(root)
  const points = cohorts[1].map((_, j): Point => [x(j), 1.03 + retention(1, j) * 1.39, z(1)])
  line(trace, points, amber, 0.023, 2)
  points.forEach((pt) => orb(trace, pt, 0.06, amber, 2))
  return ({ step, t, a, b }) => {
    tiles.forEach(({ row, week, rate, tile, label }) => {
      const h = 0.09 + (0.18 + 1.21 * a) * rate * (row === 1 ? 1 : 1 - 0.56 * b)
      tile.scale.y = h * (0.3 + 0.7 * ease(seg(t, 0.085 * (row + week), 1.15 + 0.085 * (row + week))))
      if (label) {
        label.position.y = tile.scale.y + 0.34
        label.visible = a > 0.8
      }
    })
    trace.visible = step === 2 && a > 0.8
    const week = step === 1 ? 1 : 6
    return step === 0 ? w[0] + '   ' + cohorts.length : 'C2   /   W' + week + '   ' + cohorts[1][week] + ' ÷ ' + cohorts[1][0] + ' = ' + (100 * retention(1, week)).toFixed(1) + '%'
  }
}

const retrieval: Director = ({ group, box, tag, line, orb }, w) => {
  const root = group()
  const x = (i: number) => (i - 4.5) * 0.83
  const lanes = ranks[0].map((_, j) => {
    const lane = group(root, [0, 0, (j - 1.5) * 1.25])
    line(
      lane,
      [
        [-4.02, 0, 0],
        [4.08, 0, 0],
      ],
      blue,
      0.009,
      0.9,
    )
    tag(lane, [-4.52, 0.26, 0], 'Q' + (j + 1), 0xd6f6ff, 0.3)
    const docs = Array.from({ length: 10 }, (_, i) => {
      const card = group(lane, [x(i), 0, 0])
      box(card, [0, 0.29, 0], [0.64, 0.58, 0.13], ink)
      for (let l = 0; l < 3; l++) box(card, [-0.05, 0.19 + l * 0.11, 0.074], [0.32 + 0.05 * l, 0.024, 0.02], steel, 1, 0)
      return card
    })
    const hit = group(lane)
    box(hit, [0, 0.49, 0], [0.67, 0.98, 0.17], mint, 0.88, 0.03, 0.88)
    for (let l = 0; l < 4; l++) box(hit, [-0.03, 0.28 + l * 0.14, 0.098], [0.32 + 0.04 * l, 0.044, 0.02], ink)
    orb(hit, [0, 1.13, 0], 0.062, mint, 3)
    return { docs, hit }
  })
  for (let i = 0; i < 10; i++) tag(root, [x(i), 0.25, 2.58], '#' + (i + 1), i < 3 ? mint : steel, 0.23)
  const scan = box(root, [0, 0.59, 0], [0.02, 1.36, 4.99], blue, 1.6, 0, 0.3)
  return ({ step, t, a, b }) => {
    const metrics = searchMetrics(step)
    lanes.forEach(({ docs, hit }, j) => {
      const [first, second, last] = ranks.map((row) => row[j] || 11)
      const rank = first + (second - first) * a + (last - second) * b
      hit.position.x = x(rank - 1)
      hit.visible = rank <= 10
      docs.forEach((card, i) => (card.visible = Math.abs(rank - i - 1) > 0.56))
    })
    scan.position.x = x((9 * (t % 4)) / 4)
    return w[0] + '   ' + (100 * metrics.recall).toFixed(0) + '%    /    MRR  ' + metrics.mrr.toFixed(3)
  }
}
export const research = { 'machine-learning': classifier, 'hypothesis-test': hypothesis, cohorts: retentionMap, 'search-ranking': retrieval }
