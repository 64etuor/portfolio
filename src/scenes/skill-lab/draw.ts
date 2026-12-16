// 900 × 340 논리 좌표계. 각 장면의 모델을 같은 재생 시점에서 다시 그릴 수 있게 한다.
import type { Frame } from '../_host/types'
import type { LabId } from './copy'
import { capability, schedule } from './model'

const mint = '#72f5d1',
  ice = '#77c6ff',
  gold = '#ffca79',
  red = '#ff897e',
  white = '#edf8ff',
  muted = '#a2bbc9',
  edge = '#35596c',
  dark = '#0b1d2b'
type Point = [number, number]
function pen(c: CanvasRenderingContext2D) {
  function box(x: number, y: number, w: number, h: number, fill = dark, stroke = edge, r = 10) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fillStyle = fill
    c.fill()
    c.strokeStyle = stroke
    c.lineWidth = 2
    c.stroke()
  }
  function text(value: string, x: number, y: number, size = 22, color = white, width = 820, align: CanvasTextAlign = 'center') {
    c.fillStyle = color
    c.font = '600 ' + size + 'px system-ui, sans-serif'
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillText(value, x, y, width)
  }
  function path(points: Point[], stroke = edge, width = 2, fill?: string) {
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    if (fill) {
      c.closePath()
      c.fillStyle = fill
      c.fill()
    }
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
  function dot(x: number, y: number, r = 6, color = mint) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  function flow(x: number, y: number, u: number, v: number, p: number, color = mint) {
    path(
      [
        [x, y],
        [u, v],
      ],
      color,
      2,
    )
    dot(x + (u - x) * p, y + (v - y) * p, 7, color)
  }
  return { box, text, path, dot, flow }
}
type Plot = (tools: ReturnType<typeof pen>, words: string[], step: number, progress: number) => void
const plots: Record<LabId, Plot> = {
  capability({ box, text, path }, w, s) {
    const { mean, sigma, lower, upper, cpk } = capability(s)
    const x = (v: number) => 40 + (v - 9.2) * 360
    const density = (v: number) => Math.exp(-0.5 * ((v - mean) / sigma) ** 2)
    const points: Point[] = []
    for (let i = 0; i <= 160; i++) {
      const v = 9.2 + i / 100
      const y = 255 - density(v) * 160
      points.push([x(v), y])
      if (i % 4 === 0) box(x(v) - 5, y, 10, 256 - y, v > upper || v < lower ? red : '#278e92', dark, 1)
    }
    path(points, mint, 3)
    for (const limit of [lower, upper]) {
      path(
        [
          [x(limit), 78],
          [x(limit), 267],
        ],
        gold,
      )
      text((limit === lower ? 'LSL  ' : 'USL  ') + limit.toFixed(2), x(limit), 61, 19, gold)
    }
    path(
      [
        [40, 257],
        [615, 257],
      ],
      muted,
    )
    box(640, 53, 227, 215)
    text('Cpk', 753, 83, 23, muted)
    text(cpk.toFixed(2), 753, 137, 56, cpk < 1 ? gold : mint)
    text(w[0] + '   ' + mean.toFixed(2), 753, 199, 21, white, 202)
    text(w[1] + '   ' + sigma.toFixed(2), 753, 235, 21, white, 202)
  },
  schedule({ box, text, path }, w, s, p) {
    const tasks = schedule(s)
    const x = (day: number) => 200 + day * 56
    for (let i = 0; i < 12; i++) {
      text(String(i + 1), x(i) + 28, 52, 18, muted)
      path(
        [
          [x(i), 70],
          [x(i), 256],
        ],
        edge,
        1,
      )
    }
    tasks.forEach(({ start, end }, i) => {
      const y = 76 + i * 47
      text(w[i], 105, y + 15, 22, white, 148)
      const color = s === 1 && i === 1 ? red : [ice, mint, gold, ice][i]
      box(x(start) + 2, y, (end - start) * 56 - 4, 31, color, color, 4)
      if (i < 3)
        path(
          [
            [x(end) - 8, y + 31],
            [x(end) - 8, y + 39],
            [x(tasks[i + 1].start) + 12, y + 39],
            [x(tasks[i + 1].start) + 12, y + 47],
          ],
          white,
        )
    })
    const today = x(p * 11)
    path(
      [
        [today, 70],
        [today, 258],
      ],
      gold,
    )
    text(s === 1 ? 'D7 – D8   !' : w[4] + '   D' + tasks[3].end, 450, 286, 22, s === 1 ? red : mint)
  },
  'data-validation'({ box, text, path }, w, s, p) {
    const rows = [
      ['SN 041', '10.02'],
      ['SN 041', '10.02'],
      ['SN 042', '—'],
      ['SN 043', '9.98'],
    ]
    text(w[0], 165, 54, 20, muted)
    text(w[1], 355, 54, 20, muted)
    rows.forEach(([sn, value], i) => {
      const y = 79 + 51 * i
      const valid = i === 0 || i === 3
      const color = s === 0 ? ice : valid ? mint : red
      box(62, y, 395, 43, dark, color, 5)
      text(sn, 165, y + 22)
      text(value, 355, y + 22)
      if (s !== 0) text(valid ? '✓' : w[i + 1], 548, y + 22, 23, color, 135)
      if (s === 2 && valid)
        path(
          [
            [594, y + 22],
            [650, 173],
          ],
          mint,
        )
    })
    box(650, 105, 190, 137)
    text(s === 2 ? '2 / 4' : '—', 745, 153, 41, mint)
    text(w[4], 745, 207, 20, muted)
    path(
      [
        [60, 80 + p * 197],
        [461, 80 + p * 197],
      ],
      ice,
      2,
    )
  },
  'api-flow'({ box, text, flow, path }, w, s, p) {
    for (let i = 0; i < 3; i++) {
      const x = 40 + i * 292
      if (i < 2) flow(x + 232, 160, x + 292, 160, p, i <= s ? mint : edge)
      box(x, 64, 232, 195, dark, i === s ? mint : edge)
      text(w[i], x + 116, 97, 23, white, 210)
      text(['OPC UA', 'POST /readings', '201 Created'][i], x + 116, 229, 19, muted)
      if (i === 0)
        path(
          Array.from({ length: 90 }, (_, j) => [x + 26 + j * 2, 163 + 20 * Math.sin(j * 0.16 + p * 6.28)]),
          ice,
          3,
        )
      else text(i === 1 ? '23.6 °C' : s === 2 ? '✓   #041' : '···', x + 116, 163, 33, i <= s ? mint : muted)
    }
  },
  'desktop-app'({ box, text, dot, flow }, w, s, p) {
    flow(397, 163, 503, 163, p, s ? mint : edge)
    for (let i = 0; i < 2; i++) {
      const x = 45 + 458 * i
      box(x, 53, 352, 218)
      for (let j = 0; j < 3; j++) dot(x + 22 + j * 17, 76, 4, [red, gold, mint][j])
      text(i ? 'WEB / React' : 'APP / Electron', x + 229, 77, 18, muted)
      const started = s > i
      for (let j = 0; j < 3; j++) {
        const y = 100 + 53 * j
        box(x + 16, y, 320, 43, j === 1 ? '#164155' : dark, j === 1 ? ice : edge, 5)
        text('WO–0' + (31 + j), x + 95, y + 22, 21)
        text(w[Number(j === 1 && started)], x + 244, y + 22, 20, j === 1 && started ? mint : muted)
      }
    }
  },
  'av-sync'({ box, text, path, dot }, w, s, p) {
    const t = (s + p) / 3
    text(w[0], 92, 100, 22, white, 131)
    text(w[1], 92, 211, 22, white, 131)
    for (let i = 0; i < 3; i++) {
      const x = 170 + i * 230
      box(x, 60, 224, 81, i === s ? '#155059' : dark, i === s ? mint : edge)
      text('0' + (i + 1), x + 112, 101, 35, i === s ? mint : muted)
      for (let j = 0; j < 54; j++) {
        const a = 4 + Math.abs(Math.sin(j * 2.4)) * Math.exp(-j / 18) * 53
        path(
          [
            [x + j * 4.2, 211 - a],
            [x + j * 4.2, 211 + a],
          ],
          i === s ? gold : edge,
          3,
        )
      }
    }
    const x = 170 + t * 690
    path(
      [
        [x, 49],
        [x, 270],
      ],
      white,
      3,
    )
    dot(x, 49, 6)
    text((t * 9).toFixed(2) + ' s', Math.min(x, 835), 289, 18, mint)
  },
  'spatial-ui'({ path, text, dot }, w, s, p) {
    // 투영 전 카메라의 방위각과 줌을 보간해 같은 물체를 정면에서 본다.
    const k = s === 2 ? Math.min(1, p * 2) : 0
    const yaw = (1 - k) * (0.45 + 0.12 * Math.sin(p * Math.PI))
    function project(x: number, y: number, z: number): Point {
      const d = 650 + z * Math.cos(yaw) - x * Math.sin(yaw)
      const scale = ((1 + k * 0.55) * 650) / d
      return [450 + (x * Math.cos(yaw) + z * Math.sin(yaw)) * scale, 163 + (y - 0.26 * z * (1 - k) + 22 * k) * scale]
    }
    const rect = (x: number, y: number, z: number, b: number, h: number, d: number, color: string, fill: string) => {
      path([project(x, y, z), project(x + b, y, z), project(x + b, y + h, z + d), project(x, y + h, z + d)], color, 3, fill)
    }
    rect(-238, 75, -54, 476, 0, 190, ice, '#17364a')
    rect(-15, 5, 35, 30, 66, 0, muted, '#29485a')
    rect(-121, -95, 35, 242, 135, 0, s ? mint : ice, '#122637')
    rect(-108, -81, 35, 216, 106, 0, edge, '#194659')
    rect(-92, 75, -30, 184, 0, 53, muted, dark)
    for (let i = 0; i < 10; i++) rect(-83 + 17 * i, 75, -23, 12, 0, 38, edge, ice)
    text(w[s ? 1 : 0], ...project(0, -28, 35), 23, mint)
    if (s === 1) {
      dot(495, 150, 17 + p * 15, '#72f5d144')
      dot(495, 150, 7)
    }
  },
  fixture({ box, dot, path, text }, w, s, p) {
    box(154, 45, 592, 237, '#142f40', ice, 18)
    for (const x of [182, 718])
      for (const y of [73, 254]) {
        dot(x, y, 10, edge)
        dot(x, y, 5, dark)
      }
    const offset = s === 0 ? 42 + 8 * Math.sin(p * Math.PI) : 0
    box(275 + offset, 99 - offset, 350, 130, '#234d61', mint, 18)
    for (const x of [310, 590]) {
      dot(x + offset, 164 - offset, 18, dark)
      dot(x, 164, 12, gold)
      const y = s === 2 ? 104 : 62
      box(x - 26, y - 11, 52, 24, ice, white, 4)
    }
    dot(450, 164, 24, dark)
    dot(450, 164, 14, s === 2 ? mint : edge)
    path(
      [
        [310, 164],
        [215, 164],
        [155, 199],
      ],
      gold,
    )
    text(w[0], 91, 199, 21, gold, 115)
    path(
      [
        [590, 68],
        [693, 68],
        [755, 100],
      ],
      ice,
    )
    text(w[2], 815, 100, 21, ice, 108)
    path(
      [
        [450, 164],
        [505, 250],
        [755, 250],
      ],
      mint,
    )
    text(w[1], 815, 250, 21, mint, 106)
  },
  'cloud-layout'({ box, text, flow }, w, s, p) {
    flow(180, 164, 254, 164, p)
    for (const y of [99, 229]) {
      flow(410, 164, 490, y, p, s > 0 ? mint : edge)
      flow(636, y, 712, 164, p, s > 1 ? gold : edge)
      box(490, y - 37, 146, 74, dark, s > 0 ? mint : edge)
      text('ECS ' + (y === 99 ? 'A' : 'B'), 563, y)
    }
    for (const [x, name] of [
      [30, 'HTTPS'],
      [254, 'ALB'],
      [712, 'RDS'],
    ] as const) {
      box(x, 128, 152, 72, dark, x === 712 ? gold : ice)
      text(name, x + 76, 164, 26)
    }
    w.forEach((label, i) => text(label, [106, 330, 563, 788][i], 43, 20, muted, 160))
  },
  'infra-code'({ box, text, flow }, w, s, p) {
    box(64, 67, 313, 190)
    ;['module "service" {', '  source = "./ecs"', '  count = var.tasks', '}'].forEach((v, i) => text(v, 87, 108 + i * 37, 21, i === 2 ? gold : ice, 260, 'left'))
    for (let i = 0; i < 2; i++) {
      const y = 50 + 126 * i
      flow(377, 162, 493, y + 53, p, s ? mint : edge)
      box(493, y, 344, 106, dark, s === 2 ? mint : edge)
      text(w[i], 514, y + 29, 22, white, 225, 'left')
      for (let j = 0; j < (i ? 3 : 1); j++) box(516 + j * 59, y + 56, 48, 28, s === 2 ? mint : dark, s ? mint : edge, 4)
      text(['.tfvars', '+ ' + (i ? 3 : 1), '✓'][s], 778, y + 68, 21, mint)
    }
  },
  failover({ box, text, flow, dot }, w, s, p) {
    box(50, 124, 160, 78)
    text('ALB', 130, 163, 28)
    for (let i = 0; i < 2; i++) {
      const y = 50 + i * 125
      const lost = s === 1 && !i
      const color = lost ? red : mint
      flow(210, 163, 360, y + 51, lost ? 0 : p, lost ? edge : mint)
      box(360, y, 487, 102, dark, color)
      text('AZ–' + (i ? 'B' : 'A'), 421, y + 51, 24, color)
      for (let j = 0; j < 3; j++) {
        box(484 + j * 45, y + 27, 34, 48, '#173549', edge, 5)
        dot(501 + j * 45, y + 61, 4, color)
      }
      text(w[i ? 0 : s], 718, y + 36, 21, color, 177)
      text(s === 1 ? (i ? '100%' : '0%') : '50%', 718, y + 71, 24)
    }
  },
  observability({ box, text, path, dot }, w, s, p) {
    box(41, 47, 529, 227)
    text(w[0] + '   ' + (s ? '5.2%' : '0.2%'), 65, 80, 23, s ? red : mint, 265, 'left')
    const pts: Point[] = Array.from({ length: 100 }, (_, i) => [66 + i * 4.8, 171 - 7 * Math.sin(i * 0.8) - (s ? 79 * Math.exp(-((i - 70) ** 2) / 75) : 0)])
    path(pts, s ? red : mint, 3)
    dot(...pts[Math.floor(p * 99)], 6, gold)
    text(w[2], 66, 230, 18, muted, 157, 'left')
    text(['200   GET /jobs', '502   GET /jobs', '502   DB timeout'][s], 376, 230, 23, s ? gold : mint, 302)
    box(598, 47, 260, 227)
    text(w[1], 728, 87, 22, muted, 231)
    text('72%', 728, 153, 53, mint)
    box(631, 212, 194, 16, edge, edge, 6)
    box(631, 212, 140, 16, mint, mint, 6)
  },
  'process-risk'({ box, text, flow, path, dot }, w, s, p) {
    for (let i = 0; i < 3; i++) {
      const x = 42 + i * 291
      const color = [red, gold, mint][i]
      if (i < 2) flow(x + 231, 155, x + 291, 155, p, s > i ? mint : edge)
      box(x, 52, 231, 225, dark, s === i ? color : edge)
      text(['PFMEA', 'CONTROL PLAN', 'SOP'][i], x + 115, 88, 21, color)
      box(x + 56, 135, 118, 51, '#203746', muted, 5)
      for (let j = 0; j < 4; j++) dot(x + 79 + 24 * j, 160, 7, j === (i === 0 ? 3 : 0) ? color : muted)
      path(
        [
          [x + 68, 122],
          [x + 90, 122],
          [x + 79, 132],
        ],
        color,
        2,
        color,
      )
      text(w[i], x + 115, 231, 21, white, 205)
    }
  },
  'quality-audit'({ box, text, path }, w, s, p) {
    for (let i = 0; i < 3; i++) {
      const y = 56 + i * 76
      const missing = i === 1 && s !== 2
      const color = missing ? gold : mint
      box(50, y, 470, 64, dark, i === s ? ice : edge)
      text('R–0' + (i + 1), 110, y + 33, 19, muted)
      text(w[i], 180, y + 33, 22, white, 237, 'left')
      text(missing ? '—' : '✓', 472, y + 33, 26, color)
    }
    path(
      [
        [519, 164],
        [599, 164],
      ],
      gold,
      3,
    )
    box(599, 81, 250, 169, dark, s === 2 ? mint : gold)
    text('R–02', 724, 116, 21, muted)
    text(s === 2 ? '3 / 3' : '2 / 3', 724, 165, 36, white)
    text(s ? w[s + 2] : 'QMS', 724, 216, 22, s === 2 ? mint : gold, 230)
    if (!s)
      path(
        [
          [50, 57 + 215 * p],
          [520, 57 + 215 * p],
        ],
        ice,
        3,
      )
  },
  requirements({ box, text, flow }, w, s, p) {
    for (let i = 0; i < 2; i++) {
      const y = 57 + i * 96
      box(53, y, 212, 61)
      text('SN–0041', 159, y + 30, 24)
      flow(265, y + 30, 377, 135, p)
      flow(529, 135, 627, y + 30, p, s && i ? red : mint)
      box(627, y, 220, 61, dark, s && i ? red : mint)
      text(s && i ? '409 Conflict' : '201 Created', 737, y + 30, 21, s && i ? red : mint)
    }
    box(377, 97, 152, 76, dark, gold)
    text(s ? 'UNIQUE' : 'POST', 453, 135, 24, gold)
    text(w[s], 450, 267, 25, s === 2 ? mint : white)
  },
}

export function draw(c: CanvasRenderingContext2D, frame: Frame, id: LabId, words: string[], steps: string[], selected: number | null) {
  const { w, h, t } = frame
  if (!w || !h) return
  const phase = selected ?? Math.floor(t / 3) % 3
  const p = selected === null ? (t % 3) / 3 : 0.85
  const scale = Math.min(w / 900, h / 340)
  c.clearRect(0, 0, w, h)
  c.save()
  c.translate((w - 900 * scale) / 2, (h - 340 * scale) / 2)
  c.scale(scale, scale)
  const tools = pen(c)
  for (let x = 20; x < 900; x += 24) for (let y = 16; y < 310; y += 24) tools.dot(x, y, 1, '#365060')
  plots[id](tools, words, phase, p)
  tools.text('0' + (phase + 1) + '   ' + steps[phase], 45, 314, 19, mint, 240, 'left')
  for (let i = 0; i < 3; i++) {
    const x = 310 + i * 184
    tools.path(
      [
        [x, 315],
        [x + 170, 315],
      ],
      edge,
      4,
    )
    const progress = i < phase ? 1 : i === phase ? (selected === null ? p : 1) : 0
    tools.path(
      [
        [x, 315],
        [x + 170 * progress, 315],
      ],
      mint,
      4,
    )
  }
  c.restore()
  return phase
}
