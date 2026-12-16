// 서비스 계층과 클라이언트 화면. 3D 기기 위에 같은 작업 지시의 상태를 단계별로 그린다.
import { bookingTrace } from './model'
import type { Object3D } from 'three'
import type { Director, Studio } from './build'
import { amber, blue, ink, mint, red, steel, type Point } from './data'

const teal = '#73f9d4',
  white = '#e4f3fc',
  gray = '#93afc9',
  gold = '#ffc76f'
function screen(c: CanvasRenderingContext2D, ratio = 1.6) {
  function block(x: number, y: number, w: number, h: number, fill: string, r = 0) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fillStyle = fill
    c.fill()
  }
  function text(s: string, x: number, y: number, size: number, color = white, width = 700) {
    c.font = '600 ' + size + 'px system-ui,sans-serif'
    c.fillStyle = color
    c.textBaseline = 'middle'
    // 가로·세로가 다른 디스플레이에서도 글자 비율을 보존한다.
    c.save()
    c.translate(x, y)
    const stretch = Math.min(1.6 / ratio, 1.55)
    c.scale(stretch, Math.min(1, Math.sqrt(ratio / 1.6)))
    c.fillText(s, 0, 0, width / stretch)
    c.restore()
  }
  const grad = c.createLinearGradient(0, 0, 768, 480)
  grad.addColorStop(0, '#132837')
  grad.addColorStop(1, '#060d19')
  c.fillStyle = grad
  c.fillRect(0, 0, 768, 480)
  return { block, text }
}

function device(k: Studio, parent: Object3D, pos: Point, width: number, height: number, paint: (c: CanvasRenderingContext2D, i: number) => void) {
  const unit = k.group(parent, pos)
  k.box(unit, [0, 0, -0.11], [width + 0.21, height + 0.21, 0.18], steel, 0, 0.09)
  k.box(unit, [0, 0, -0.035], [width + 0.155, height + 0.155, 0.068], ink, 0, 0.032)
  if (height > width * 1.35) {
    k.box(unit, [0, height * 0.47, 0.023], [width * 0.31, 0.065, 0.025], 0x02050b)
    k.box(unit, [0, -height * 0.48, 0.024], [width * 0.38, 0.026, 0.021], steel, 1)
    k.box(unit, [width / 2 + 0.108, 0.63, -0.099], [0.035, 0.4, 0.059], steel)
  }
  const screens = [0, 1, 2].map((i) => k.panel(unit, [0, 0, 0.01], width, height, (c) => paint(c, i)))
  k.contact(parent, pos[0], pos[2], width * 1.28, 1.56)
  return { unit, show: (step: number) => screens.forEach((panel, i) => (panel.visible = i === step)) }
}

const architecture: Director = (k, w) => {
  const { group, box, tag, cable, orb, ring, plate } = k
  const base = group()
  const tiers = [mint, blue, amber].map((color, i) => {
    const g = group(base)
    box(g, [0, 0, 0], [5.8, 0.13, 2.86], color, 0.62, 0.035, 0.21)
    for (const d of [-1, 1]) {
      box(g, [0, 0.04, d * 1.414], [5.8, 0.035, 0.025], color, 1.4, 0)
      box(g, [d * 2.89, 0.04, 0], [0.024, 0.035, 2.84], color, 1.4, 0)
    }
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 1.7
      if (i === 2) {
        for (let a = 0; a < 3; a++) {
          k.cylinder(g, [x, 0.18 + a * 0.16, 0], 0.54, 0.15, ink)
          ring(g, [x, 0.26 + a * 0.16, 0], 0.53, color, 0.014, 1.75)
        }
      } else if (i === 1) {
        box(g, [x, 0.29, 0], [1.19, 0.44, 1.22], ink)
        for (let j = 0; j < 6; j++) box(g, [x - 0.47 + j * 0.18, 0.3, 0.62], [0.073, 0.17, 0.024], color, 1.6)
        box(g, [x, 0.52, 0], [0.82, 0.018, 0.82], color, 0.76)
      } else {
        const pane = k.panel(g, [x, 0.13, 0], 1.48, 1.79, (c) => {
          const { block, text } = screen(c)
          text(['WEB', 'APP', 'KIOSK'][j], 46, 91, 72, teal)
          for (let l = 0; l < 4; l++) {
            block(52, 180 + l * 65, 112, 38, teal, 7)
            block(201, 180 + l * 65, 480 - l * 56, 38, '#386683', 7)
          }
        })
        pane.rotation.x = -Math.PI / 2
      }
    }
    tag(g, [3.93, 0.04, 0.07], w[i], color, 0.34)
    return g
  })
  plate(base, 6.44, 3.26)
  for (const d of [-1, 1]) {
    cable(
      base,
      [
        [d * 2.58, 0.18, 1.08],
        [d * 3.25, 1.5, 1.08],
        [d * 2.58, 3.22, 1.08],
      ],
      d < 0 ? mint : amber,
      0.4,
    )
    orb(base, [d * 2.58, 0.18, 1.08], 0.085)
  }
  return ({ t, step, a, b }) => {
    tiers.forEach((g, i) => {
      g.position.y = 0.19 + (2 - i) * (1.09 + 0.36 * a - 0.2 * b)
      g.position.x = -0.5 * Math.sin(i * 1.8) * a + 0.13 * Math.sin((t * Math.PI) / 3 + i)
    })
    return ['UI    →    GET /bookings', 'API   →    SELECT', 'DB    →    200 OK'][step]
  }
}

const frontend: Director = (k, w) => {
  const root = k.group()
  const browser = device(k, root, [-1.33, 1.6, 0], 6.12, 3.77, (c, i) => {
    const { block, text } = screen(c)
    block(0, 0, 768, 56, '#213748')
    ;['#ff8978', gold, teal].forEach((color, j) => block(22 + j * 23, 22, 13, 13, color, 7))
    text('studio   /   bookings', 302, 28, 19, gray)
    text(w[0], 34, 102, 34)
    text('10:00 – 18:00', 550, 104, 20, teal)
    for (let d = 0; d < 5; d++) {
      block(34 + d * 142, 150, 126, 235, i && d === 2 ? '#245665' : '#132a40', 12)
      text(['MON', 'TUE', 'WED', 'THU', 'FRI'][d], 53 + 142 * d, 181, 20, gray)
      for (let j = 0; j < 3; j++) {
        const active = d === 2 && j === 1 && i > 0
        block(45 + d * 142, 212 + j * 53, 104, 42, active ? teal : '#203c54', 6)
        text(10 + j * 2 + ':00', 69 + 142 * d, 234 + 53 * j, 20, active ? '#062c33' : white)
      }
    }
    text(i === 2 ? w[2] : w[1], 35, 434, 24, i === 2 ? teal : gray)
    block(552, 408, 173, 49, i ? teal : '#28455c', 12)
    text(i === 2 ? '✓  12:00' : '12:00  →', 590, 433, 22, inkCss)
  })
  const mobile = device(k, root, [3.09, 1.52, 0.72], 1.82, 3.55, (c, i) => {
    const { block, text } = screen(c, 0.54)
    block(275, 13, 218, 12, '#020910', 6)
    text('STUDIO', 58, 62, 31, teal)
    text(w[0], 58, 122, 45, white, 651)
    for (let j = 0; j < 3; j++) {
      const active = i > 0 && j === 1
      block(56, 168 + j * 65, 655, 56, active ? teal : '#223c53', 13)
      text(10 + j * 2 + ':00', 101, 196 + j * 65, 32, active ? inkCss : gray)
    }
    text(i === 2 ? w[2] : w[1], 62, 419, 36, teal, 652)
  })
  mobile.unit.rotation.y = -0.3
  const pointer = k.ring(root, [0, 0, 0.13], 0.15, amber, 0.022)
  pointer.rotation.x = 0
  const glow = k.orb(root, [0, 0, 0.13], 0.058, amber)
  const stream = k.group(root)
  k.cable(stream, [
    [1.7, 1.31, 0.05],
    [2.03, 1.3, 0.45],
    [2.34, 1.31, 0.56],
  ])
  return ({ step, a, b, t }) => {
    browser.show(step)
    mobile.show(step)
    pointer.position.set(-2.53 + a * 1.23 + 2 * b, 1.96 - 0.73 * a - 1.14 * b, 0.14)
    glow.position.copy(pointer.position)
    pointer.scale.setScalar(1 + 0.32 * Math.sin(t * Math.PI * 2))
    mobile.unit.position.z = 0.52 + 0.55 * a
    stream.visible = step === 1
    return ['React   /   Calendar', 'state.slot = 12:00', 'POST /bookings   ·   201'][step]
  }
}
const inkCss = '#0c2031'

const fieldApp: Director = (k, w) => {
  const root = k.group()
  k.plate(root, 9.7, 4.75)
  const sample = k.group(root, [-2.97, 0.04, 0])
  k.box(sample, [0, 0.41, 0], [2.65, 0.79, 2.18], 0x394650)
  for (let j = 0; j < 6; j++) {
    const x = (j - 2.5) * 0.38
    k.box(sample, [x, 0.87, -0.48], [0.28, 0.27, 0.98], steel)
    k.cylinder(sample, [x, 1.04, -0.7], 0.087, 0.08, j % 2 ? red : amber)
  }
  const code = k.panel(sample, [0, 0.818, 0.54], 1.93, 0.84, (c) => {
    const { block, text } = screen(c)
    block(0, 0, 768, 480, '#f3f4ee')
    for (let i = 0; i < 58; i++) block(45 + i * 11.6, 30, i % 4 ? 4 : 10, 289, '#071824')
    text('PACK – 0041', 78, 400, 65, inkCss)
  })
  code.rotation.x = -Math.PI / 2
  const scan = k.box(sample, [0, 0.84, 0], [2.37, 0.025, 0.036], red, 3)
  const phone = device(k, root, [0, 1.94, 0.61], 2.07, 3.58, (c, i) => {
    const { block, text } = screen(c, 0.54)
    text('QA   /   04', 55, 48, 29, gray)
    text(w[0], 56, 110, 50, white, 650)
    ;[w[1], w[2], w[3]].forEach((name, j) => {
      text(name, 56, 181 + 63 * j, 29, gray, 273)
      text(['SN–0041', i ? '10.02 mm' : '—', i ? 'PASS' : '—'][j], 411, 181 + 63 * j, 32, j === 2 ? teal : white, 315)
    })
    block(54, 371, 659, 71, i === 2 ? teal : '#294960', 16)
    text(i === 2 ? w[5] : w[4], 125, 405, 36, i === 2 ? inkCss : white, 561)
  })
  const fan = k.group(root, [3.02, 1.55, -0.67])
  for (let i = 0; i < 3; i++) k.box(fan, [i * 0.065, 0, -i * 0.087], [2.42, 3.03, 0.038], 0xb3d2db).rotation.z = -0.041 * (i + 1)
  const report = device(k, root, [2.99, 1.54, -0.51], 2.34, 2.95, (c, i) => {
    const { block, text } = screen(c, 0.8)
    block(0, 0, 768, 480, '#e3eced')
    text('QC / 0041', 50, 60, 58, inkCss)
    block(50, 103, 665, 2, '#617788')
    ;[w[1], w[2], 'LSL', 'USL'].forEach((label, j) => {
      text(label, 53, 146 + j * 61, 28, '#405461', 310)
      text(i === 2 ? ['SN–0041', '10.02 mm', '9.50 mm', '10.50 mm'][j] : '—', 386, 146 + j * 61, 30, inkCss, 320)
      block(50, 174 + j * 61, 665, 1, '#b0c0c9')
    })
    text(i === 2 ? '✓   PASS' : 'PENDING', 53, 411, 46, i === 2 ? '#076550' : '#597585')
  })
  report.unit.rotation.y = -0.39
  const path = k.group(root)
  k.cable(
    path,
    [
      [0.89, 1.14, 0.47],
      [1.47, 0.97, 0.04],
      [2.21, 1.37, -0.4],
    ],
    mint,
  )
  return ({ step, t, a, b }) => {
    phone.show(step)
    report.show(step)
    phone.unit.rotation.y = 0.46 * (1 - a) - 0.15 * b
    scan.position.z = 0.52 + 0.4 * Math.sin(t * Math.PI)
    path.visible = step === 2
    report.unit.position.y = 1.56 + 0.42 * b
    report.unit.position.z = -0.51 + 0.94 * b
    report.unit.rotation.y = -0.4 + 0.14 * b
    fan.rotation.y = -0.4
    fan.position.y = 1.55 + 0.18 * b
    return ['SCAN   SN–0041', '10.02 mm   /   PASS', 'QC–0041   →   PDF'][step]
  }
}

const requirements: Director = (k, w) => {
  const root = k.group()
  const spec = device(k, root, [-1.65, 1.45, 0], 5.52, 3.68, (c, i) => {
    const { block, text } = screen(c)
    text('PRD    /    0041', 42, 49, 26, teal)
    text(w[i], 42, 115, 40, white, 678)
    block(42, 160, 676, 2, '#365a71')
    ;['GIVEN', 'WHEN', 'THEN'].forEach((label, j) => {
      const y = 217 + j * 87
      text(label, 42, y, 25, gray)
      text(w[3 + j], 195, y, 28, j === 2 ? (i === 0 ? gold : teal) : white, 510)
      block(40, y + 38, 677, 1, '#2b4357')
    })
  })
  const tablet = device(k, root, [2.72, 1.42, 0.32], 2.92, 3.66, (c, i) => {
    const { block, text } = screen(c, 0.8)
    text('SERIAL    /    02', 42, 47, 27, gray)
    block(48, 90, 666, 124, white, 8)
    for (let a = 0; a < 60; a++) block(81 + a * 10, 106, a % 3 ? 4 : 8, 63, inkCss)
    text('SN–0041', 245, 195, 26, inkCss)
    text('01     201 Created', 62, 274, 37, teal, 647)
    text(['02     201 Created', '02     UNIQUE ?', '02     409 Conflict'][i], 62, 338, 37, i === 0 ? '#ff877c' : gold, 648)
    text(['FAIL    × 2', 'TEST    →', 'PASS    ✓'][i], 62, 425, 43, i === 0 ? '#ff877c' : teal)
  })
  spec.unit.rotation.y = 0.17
  tablet.unit.rotation.y = -0.31
  const scan = k.box(tablet.unit, [0, 0.68, 0.05], [2.72, 0.024, 0.01], red, 2.1)
  return ({ step, t, a, b }) => {
    spec.show(step)
    tablet.show(step)
    tablet.unit.position.z = 0.32 + 0.51 * b
    spec.unit.rotation.y = 0.17 - 0.11 * a
    scan.position.y = 0.68 + 0.38 * Math.sin(t * Math.PI)
    return ['SN–0041    /    × 2', 'UNIQUE (serial_no)', '409 Conflict   /   PASS'][step]
  }
}

// HTTP 요청·응답과 저장소를 한 프레임에 놓고 실제 검증 결과로 갱신한다.
const backend: Director = (k, w) => {
  const root = k.group()
  const trace = bookingTrace(['25:00', '12:00', '12:00'])
  const statuses = { 422: 'Unprocessable Entity', 201: 'Created', 409: 'Conflict' }
  const api = device(k, root, [-2.36, 1.86, 0], 5.26, 3.98, (c, i) => {
    const { text, block } = screen(c, 1.32)
    const { time, status } = trace[i]
    const accent = status === 201 ? teal : gold
    block(28, 26, 118, 48, teal, 8)
    text('POST', 46, 50, 28, inkCss)
    text('/bookings', 170, 49, 34)
    text('HTTP/1.1', 554, 49, 22, gray)
    block(30, 99, 704, 2, '#325167')
    text('REQUEST  ·  application/json', 35, 139, 24, gray)
    text('{ "slot": "' + time + '" }', 35, 194, 37)
    block(30, 248, 704, 2, '#325167')
    text('RESPONSE', 35, 291, 24, gray)
    text(status + ' ' + statuses[status], 35, 346, 37, accent, 693)
    text(status === 201 ? '{ "id": 41, "slot": "12:00" }' : status === 422 ? '{ "error": "invalid_time" }' : '{ "error": "slot_taken" }', 35, 418, 28, white, 687)
  })
  const db = device(k, root, [2.96, 1.82, 0], 3.98, 3.42, (c, i) => {
    const { block, text } = screen(c, 1.16)
    const { status, count } = trace[i]
    text('PostgreSQL', 36, 54, 36, white)
    text('bookings', 465, 54, 28, teal)
    block(31, 101, 706, 60, '#24445a', 6)
    text('id', 58, 130, 29)
    text('slot  ·  UNIQUE', 275, 130, 29)
    text(count ? '41' : '—', 58, 213, 40)
    text(count ? '12:00' : '—', 275, 213, 40)
    block(31, 275, 706, 2, '#35576b')
    text(status === 422 ? 'NO QUERY' : status === 201 ? 'INSERT  →  COMMIT' : 'UNIQUE  →  ROLLBACK', 36, 339, 35, status === 201 ? teal : gold, 696)
    text('COUNT(*)   ' + count, 36, 424, 32, white)
  })
  api.unit.rotation.y = 0.12
  db.unit.rotation.y = -0.15
  const link = k.group(root)
  const route = k.line(
    link,
    [
      [0.17, 1.63, 0.31],
      [0.66, 1.81, 0.56],
      [1.11, 1.63, 0.32],
    ],
    mint,
    0.022,
  )
  const packet = k.orb(link, [0, 0, 0], 0.08, mint, 4)
  const validation = k.tag(root, [2.96, 0.24, 0.45], w[0], amber, 0.34)
  const responseCover = k.box(api.unit, [0, -1.09, 0.024], [5.08, 1.58, 0.012], 0x10212e, 1, 0)
  const pending = k.tag(api.unit, [-1.1, -0.92, 0.08], 'HTTP    · · ·', blue, 0.34)
  const activity = k.box(db.unit, [-1.86, -0.7, 0.042], [0.032, 0.42, 0.02], mint, 2)
  const cursor = k.box(api.unit, [-2.51, 0.46, 0.044], [0.035, 0.35, 0.024], mint, 2)
  return ({ step, t }) => {
    const { status } = trace[step]
    api.show(step)
    db.show(step)
    const elapsed = t % 4
    const resultAt = status === 422 ? 0.85 : 1.78
    responseCover.visible = pending.visible = elapsed < resultAt
    cursor.position.y = elapsed < resultAt ? 0.42 : -0.94
    activity.visible = status !== 422 && elapsed > 0.65
    activity.material = k.material(status === 409 ? amber : mint, 1.8)
    if (step === 1 && elapsed < 0.72) db.show(0)
    if (step === 2 && elapsed < 0.72) db.show(1)
    cursor.material = k.material(status === 201 ? mint : amber, 1.7)
    validation.visible = status === 422
    link.visible = status !== 422
    const progress = Math.min(1, elapsed / resultAt)
    packet.visible = progress < 1
    route.curve.getPoint(Math.sin(progress * Math.PI), packet.position)
    packet.material = k.material(status === 409 ? amber : mint, 3)
    if (elapsed < resultAt) return 'POST /bookings   ·   ' + trace[step].time
    return 'POST /bookings   →   ' + status + '   ' + w[step + 1]
  }
}

export const applications = { architecture, frontend, 'field-app': fieldApp, requirements, 'api-flow': backend }
