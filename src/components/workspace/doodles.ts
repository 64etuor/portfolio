// 스크래치 노트 한 장 — 만든 사이트마다 따로 그린 아이디어 낙서(볼펜 · 연필 · 형광펜). 글씨는 라틴 손글씨(HAND)만 쓴다(한글 손글씨 글꼴이 없다).
// 낙서는 화면을 옮겨 그리지 않는다 — 그 사이트를 만들기 전에 '무엇을 만들까' 붙든 생각(물음 · 마인드맵 · 이름 고르기 · 첫판 목록).
import { HAND, HAND_SCALE, rng } from '@/lib/desk/canvas'
import type { DeskSiteId } from '@/lib/desk/sites'

/** 장 크기(cm) — A5 에 가까운 세로 장. 캔버스는 같은 비율 */
export const NOTE_W = 15
export const NOTE_H = 21
export const NOTE_PX = { w: 1024, h: Math.round((1024 * NOTE_H) / NOTE_W) }

const PAPER = '#fbf8f0'
const DOT = '#c9ced6'
const INK = '#26398a'
const PENCIL = '#55565c'
const MARKER = 'rgba(255, 176, 0, 0.38)'

type Pt = [number, number]
type R = () => number

/** 손으로 그은 선 — 마디마다 조금씩 비껴 가고, 끝은 살짝 넘친다 */
function wobble(ctx: CanvasRenderingContext2D, r: R, pts: Pt[], jit = 2.2) {
  const out: Pt[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const len = Math.hypot(x1 - x0, y1 - y0)
    const n = Math.max(2, Math.round(len / 38))
    const nx = -(y1 - y0) / (len || 1)
    const ny = (x1 - x0) / (len || 1)
    for (let k = i === 0 ? 0 : 1; k <= n; k++) {
      const t = k / n
      const o = k === 0 || k === n ? 0 : (r() - 0.5) * jit * 2
      out.push([x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o])
    }
  }
  // 끝 넘침
  const over = (a: Pt, b: Pt) => {
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1
    const e = 2 + r() * 5
    return [a[0] + ((a[0] - b[0]) / d) * e, a[1] + ((a[1] - b[1]) / d) * e] as Pt
  }
  if (out.length > 1) {
    out[0] = over(out[0], out[1])
    out[out.length - 1] = over(out[out.length - 1], out[out.length - 2])
  }
  ctx.beginPath()
  ctx.moveTo(...out[0])
  for (let i = 1; i < out.length - 1; i++) {
    const mx = (out[i][0] + out[i + 1][0]) / 2
    const my = (out[i][1] + out[i + 1][1]) / 2
    ctx.quadraticCurveTo(out[i][0], out[i][1], mx, my)
  }
  ctx.lineTo(...out[out.length - 1])
  ctx.stroke()
}

function pen(ctx: CanvasRenderingContext2D, color: string, w: number) {
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = w
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
}

/** 손으로 그린 동그라미 — 반지름이 흔들리고, 시작점을 지나 조금 더 돈다 */
function loop(ctx: CanvasRenderingContext2D, r: R, cx: number, cy: number, rx: number, ry: number, from = -2.4) {
  const pts: Pt[] = []
  const turn = Math.PI * 2 + 0.5 + r() * 0.4
  for (let a = 0; a <= turn; a += 0.2) {
    const k = 1 + (r() - 0.5) * 0.06 + (a / turn) * 0.07
    pts.push([cx + Math.cos(from + a) * rx * k, cy + Math.sin(from + a) * ry * k])
  }
  wobble(ctx, r, pts, 1.2)
}

function rect(ctx: CanvasRenderingContext2D, r: R, x: number, y: number, w: number, h: number, jit = 1.8) {
  wobble(
    ctx,
    r,
    [
      [x, y],
      [x + w, y],
    ],
    jit,
  )
  wobble(
    ctx,
    r,
    [
      [x + w, y],
      [x + w, y + h],
    ],
    jit,
  )
  wobble(
    ctx,
    r,
    [
      [x + w, y + h],
      [x, y + h],
    ],
    jit,
  )
  wobble(
    ctx,
    r,
    [
      [x, y + h],
      [x, y],
    ],
    jit,
  )
}

function arrow(ctx: CanvasRenderingContext2D, r: R, pts: Pt[], head = 16) {
  wobble(ctx, r, pts, 3)
  const [x1, y1] = pts[pts.length - 1]
  const [x0, y0] = pts[pts.length - 2]
  const a = Math.atan2(y1 - y0, x1 - x0)
  for (const s of [-1, 1])
    wobble(
      ctx,
      r,
      [
        [x1, y1],
        [x1 - Math.cos(a + s * 0.45) * head, y1 - Math.sin(a + s * 0.45) * head],
      ],
      0.6,
    )
}

function write(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, rot = 0, color = INK) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.fillStyle = color
  ctx.font = `400 ${size * HAND_SCALE}px ${HAND}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, 0, 0)
  const w = ctx.measureText(text).width
  ctx.restore()
  return w
}

/** 형광펜 한 획 — 굵고 끝이 뭉툭하며, 종이 위에 곱해진다 */
function marker(ctx: CanvasRenderingContext2D, r: R, x0: number, y0: number, x1: number, h = 26) {
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  pen(ctx, MARKER, h)
  ctx.lineCap = 'butt'
  wobble(
    ctx,
    r,
    [
      [x0, y0],
      [x1, y0 + (r() - 0.5) * 6],
    ],
    1.2,
  )
  ctx.restore()
}

/** 커피 잔 자국 — 고르지 않은 테, 한쪽이 진하다 */
function coffeeRing(ctx: CanvasRenderingContext2D, r: R, cx: number, cy: number, rad: number) {
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.05) {
      const k = rad * (1 + Math.sin(a * 3 + i) * 0.012 + (r() - 0.5) * 0.006)
      const x = cx + Math.cos(a) * k
      const y = cy + Math.sin(a) * k
      if (a === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    const g = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad)
    g.addColorStop(0, 'rgba(150, 100, 55, 0.05)')
    g.addColorStop(1, 'rgba(150, 100, 55, 0.2)')
    ctx.strokeStyle = g
    ctx.lineWidth = 3 + i * 3
    ctx.stroke()
  }
  ctx.restore()
}

/** 종이 — 옅은 점 눈금. 왼쪽 가장자리는 묶는 천 테이프가 덮는다(note.ts SPINE) — 점도 그 안쪽부터 */
function paper(ctx: CanvasRenderingContext2D, w: number, h: number, r: R) {
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, w, h)
  // 종이 결 — 아주 옅은 얼룩
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(120, 100, 70, ${0.012 + r() * 0.02})`
    ctx.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3)
  }
  ctx.fillStyle = DOT
  const step = w / 22
  for (let y = 60; y < h - 20; y += step) for (let x = step * 1.5; x < w; x += step) ctx.fillRect(x - 1.4, y - 1.4, 2.8, 2.8)
  // 묶인 쪽에서 장을 넘겨 온 자국 — 테이프 옆으로 아주 옅은 접힌 줄
  ctx.fillStyle = 'rgba(90, 70, 40, 0.06)'
  ctx.fillRect(56, 0, 3, h)
}

// ── 사이트마다의 낙서 ──────────────────────────────────────────

/** Realish(typing-room) — 화면이 아니라 만들기 전의 생각: "사기 전에 손끝으로 느껴 볼 수 없을까?" 에서 시작해
 *  키감을 이루는 것들(소리 · 힘 · 4mm · 개조)을 그림과 함께 마인드맵으로 펼치고, "브라우저 안의 키보드" 를 그려 보고,
 *  이름을 고르고(typing room → Realish), 첫판에 넣을 것을 적었다. 글이 안 읽혀도 그림만으로 짐작되게 */
function realish(ctx: CanvasRenderingContext2D, r: R, fonts: boolean) {
  // 글자에 붙은 획(밑줄 · 취소선 · 동그라미)은 따로 난수를 쓴다 — 글꼴이 늦게 와 다시 그려도 나머지 그림이 그대로이게
  const rt = rng(4242)

  // ── 1. 물음 — 장 맨 위. "feel" 에 형광펜과 물결 밑줄, 옆에 전구
  if (fonts) {
    ctx.font = `400 ${60 * HAND_SCALE}px ${HAND}`
    const pre = ctx.measureText('what if you could ').width
    const fw = ctx.measureText('feel').width
    marker(ctx, rt, 92 + pre - 6, 134, 92 + pre + fw + 6, 44)
    write(ctx, 'what if you could feel', 92, 150, 60, -0.02)
    write(ctx, 'a switch before buying it?', 112, 222, 60, -0.025)
    pen(ctx, INK, 3)
    const wave: Pt[] = []
    for (let x = 0; x <= fw; x += 12) wave.push([92 + pre + x, 168 - (pre + x) * 0.02 + (Math.round(x / 12) % 2 ? 5 : -5)])
    wobble(ctx, rt, wave, 0.6)
  }
  pen(ctx, INK, 3)
  loop(ctx, r, 880, 150, 34, 40, -1.6)
  wobble(
    ctx,
    r,
    [
      [866, 188],
      [868, 212],
      [894, 212],
      [896, 188],
    ],
    0.8,
  )
  wobble(
    ctx,
    r,
    [
      [870, 222],
      [892, 222],
    ],
    0.6,
  )
  for (const [dx, dy, ex, ey] of [
    [-58, -30, -78, -42],
    [0, -62, 0, -86],
    [58, -30, 78, -42],
    [-62, 14, -86, 18],
    [62, 14, 86, 18],
  ])
    wobble(
      ctx,
      r,
      [
        [880 + dx, 150 + dy],
        [880 + ex, 150 + ey],
      ],
      0.5,
    )

  // ── 2. 문제 — 가게엔 사진과 사양표뿐. 그림: 키보드 사진 한 장 · 줄 친 사양표 · 물음표
  if (fonts) {
    write(ctx, 'shops: photos + spec sheets.', 96, 300, 40, -0.01, PENCIL)
    const w = write(ctx, 'you never touch it.', 96, 346, 40, -0.01, PENCIL)
    pen(ctx, PENCIL, 2.4)
    wobble(
      ctx,
      rt,
      [
        [96, 358],
        [96 + w, 354],
      ],
      1,
    )
  }
  pen(ctx, PENCIL, 2.4)
  // 사진(모서리 테이프 · 안에 키보드 실루엣)
  rect(ctx, r, 650, 262, 130, 92, 1.2)
  wobble(
    ctx,
    r,
    [
      [668, 326],
      [674, 306],
      [756, 302],
      [762, 322],
      [668, 326],
    ],
    0.8,
  )
  for (let i = 0; i < 5; i++)
    wobble(
      ctx,
      r,
      [
        [684 + i * 14, 312],
        [690 + i * 14, 312],
      ],
      0.3,
    )
  // 사양표
  rect(ctx, r, 800, 256, 96, 112, 1.2)
  for (let i = 0; i < 5; i++)
    wobble(
      ctx,
      r,
      [
        [814, 280 + i * 18],
        [882 - (i % 2) * 22, 280 + i * 18],
      ],
      0.5,
    )
  if (fonts) write(ctx, '?', 912, 330, 70, 0.1, INK)

  // ── 3. 마인드맵 — 가운데 FEEL, 둘레에 키감을 이루는 것들(낱말 옆마다 작은 그림)
  const cx = 520
  const cy = 610
  pen(ctx, INK, 3.6)
  loop(ctx, r, cx, cy, 128, 66)
  loop(ctx, r, cx, cy, 138, 74, 0.6)
  if (fonts) write(ctx, 'FEEL', cx - 92, cy + 26, 84, -0.03)
  pen(ctx, INK, 2.8)
  const branch = (to: Pt, from: Pt) => wobble(ctx, r, [from, [(from[0] + to[0]) / 2 + (r() - 0.5) * 30, (from[1] + to[1]) / 2 + (r() - 0.5) * 20], to], 1.6)
  branch([250, 482], [cx - 104, cy - 42])
  branch([744, 472], [cx + 98, cy - 46])
  branch([236, 712], [cx - 126, cy + 22])
  branch([748, 700], [cx + 120, cy + 34])
  branch([cx + 6, 800], [cx, cy + 72])
  // 소리 — 스피커와 퍼지는 물결
  pen(ctx, INK, 2.6)
  const spx = 276
  const spy = 466
  rect(ctx, r, spx, spy - 14, 18, 28, 0.6)
  wobble(
    ctx,
    r,
    [
      [spx + 18, spy - 14],
      [spx + 40, spy - 32],
      [spx + 40, spy + 32],
      [spx + 18, spy + 14],
    ],
    0.6,
  )
  for (let i = 0; i < 3; i++) {
    const rad = 22 + i * 16
    const pts: Pt[] = []
    for (let a = -0.8; a <= 0.81; a += 0.2) pts.push([spx + 44 + Math.cos(a) * rad, spy + Math.sin(a) * rad])
    wobble(ctx, r, pts, 0.5)
  }
  // 힘 — 누를수록 오르는 작은 곡선
  pen(ctx, PENCIL, 2.4)
  const fx = 892
  const fy = 480
  wobble(
    ctx,
    r,
    [
      [fx, fy],
      [fx, fy - 86],
    ],
    0.6,
  )
  wobble(
    ctx,
    r,
    [
      [fx, fy],
      [fx + 96, fy],
    ],
    0.6,
  )
  pen(ctx, INK, 2.8)
  wobble(
    ctx,
    r,
    [
      [fx + 4, fy - 14],
      [fx + 12, fy - 44],
      [fx + 56, fy - 58],
      [fx + 86, fy - 80],
    ],
    0.8,
  )
  // 4mm — 옆에서 본 키캡이 바닥까지 내려가는 화살표와 눈금
  pen(ctx, INK, 2.6)
  const tx = 412
  const ty = 752
  wobble(
    ctx,
    r,
    [
      [tx - 34, ty + 10],
      [tx - 24, ty - 16],
      [tx + 24, ty - 16],
      [tx + 34, ty + 10],
      [tx - 34, ty + 10],
    ],
    0.8,
  )
  wobble(
    ctx,
    r,
    [
      [tx - 6, ty + 10],
      [tx - 6, ty + 30],
    ],
    0.4,
  )
  wobble(
    ctx,
    r,
    [
      [tx + 6, ty + 10],
      [tx + 6, ty + 30],
    ],
    0.4,
  )
  wobble(
    ctx,
    r,
    [
      [tx - 48, ty + 62],
      [tx + 48, ty + 62],
    ],
    0.8,
  )
  pen(ctx, PENCIL, 2.2)
  arrow(
    ctx,
    r,
    [
      [tx + 54, ty - 16],
      [tx + 54, ty + 58],
    ],
    10,
  )
  // 개조 — 스프링
  pen(ctx, INK, 2.6)
  const coil: Pt[] = []
  for (let i = 0; i <= 10; i++) coil.push([900 + (i % 2 ? 18 : -18), 654 + i * 8])
  wobble(ctx, r, coil, 0.4)
  wobble(
    ctx,
    r,
    [
      [876, 650],
      [924, 650],
    ],
    0.4,
  )
  wobble(
    ctx,
    r,
    [
      [876, 738],
      [924, 738],
    ],
    0.4,
  )
  if (fonts) {
    write(ctx, 'thock? clack?', 104, 412, 36, -0.04, PENCIL)
    write(ctx, 'sound', 120, 474, 58, -0.04)
    write(ctx, 'force', 752, 468, 58, 0.02)
    write(ctx, 'curve!', 820, 530, 40, 0.04, PENCIL)
    write(ctx, 'travel', 96, 734, 56, -0.02)
    marker(ctx, rt, 100, 780, 300, 34)
    write(ctx, '4mm = all of it', 98, 792, 40, -0.02)
    write(ctx, 'mods', 762, 744, 56, 0.03)
    write(ctx, 'foam, lube, tape', 704, 792, 36, 0.03, PENCIL)
    // 냄새 — 그어 버린 생각
    const w = write(ctx, 'smell??', cx - 46, 852, 46, 0.02, PENCIL)
    pen(ctx, INK, 3)
    wobble(
      ctx,
      rt,
      [
        [cx - 54, 836],
        [cx - 46 + w + 10, 828],
      ],
      1.4,
    )
    wobble(
      ctx,
      rt,
      [
        [cx - 50, 846],
        [cx - 46 + w + 6, 838],
      ],
      1.4,
    )
  }

  // ── 4. 브라우저 안의 키보드 — 이 생각의 그림. 창 틀 · 세 점 · 안에 키 줄, 위에서 손가락이 키 하나를 누른다
  const bx = 560
  const by = 970
  const bw = 400
  const bh = 230
  pen(ctx, INK, 3)
  rect(ctx, r, bx, by, bw, bh, 1.6)
  wobble(
    ctx,
    r,
    [
      [bx, by + 34],
      [bx + bw, by + 34],
    ],
    1,
  )
  for (let i = 0; i < 3; i++) loop(ctx, r, bx + 22 + i * 22, by + 17, 6, 6)
  rect(ctx, r, bx + 110, by + 9, 200, 18, 0.6)
  // 키 줄
  pen(ctx, PENCIL, 2.2)
  const kw = 30
  const press = [2, 5]
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 10; i++) {
      const x = bx + 28 + row * 10 + i * (kw + 5)
      const y = by + 60 + row * 38
      if (row === press[0] && i === press[1]) continue
      rect(ctx, r, x, y, kw, 30, 0.6)
    }
  }
  const pkx = bx + 28 + press[0] * 10 + press[1] * (kw + 5)
  const pky = by + 60 + press[0] * 38 + 4
  ctx.fillStyle = 'rgba(60, 70, 120, 0.22)'
  ctx.fillRect(pkx + 2, pky + 2, kw - 4, 26)
  pen(ctx, INK, 2.8)
  rect(ctx, r, pkx, pky, kw, 30, 0.6)
  wobble(
    ctx,
    r,
    [
      [bx + 60, by + 192],
      [bx + bw - 60, by + 192],
    ],
    0.8,
  ) // 스페이스
  // 손가락 — 창 위에서 내려와 눌린 키에 닿는다
  pen(ctx, INK, 3)
  const fgx = pkx + kw / 2
  wobble(
    ctx,
    r,
    [
      [fgx - 20, by - 46],
      [fgx - 20, pky - 14],
    ],
    1,
  )
  wobble(
    ctx,
    r,
    [
      [fgx + 20, by - 46],
      [fgx + 20, pky - 14],
    ],
    1,
  )
  const tip: Pt[] = []
  for (let a = 0; a <= Math.PI; a += 0.25) tip.push([fgx + Math.cos(a) * 20, pky - 14 + Math.sin(a) * 20])
  wobble(ctx, r, tip, 0.5)
  wobble(
    ctx,
    r,
    [
      [fgx - 9, pky - 10],
      [fgx, pky - 16],
      [fgx + 9, pky - 10],
    ],
    0.4,
  )
  // 소리 — 눌린 키에서 오른쪽 위로
  pen(ctx, INK, 2.4)
  for (let i = 0; i < 2; i++) {
    const rad = 26 + i * 18
    const pts: Pt[] = []
    for (let a = -1.2; a <= -0.2; a += 0.2) pts.push([fgx + 30 + Math.cos(a) * rad, pky + Math.sin(a) * rad])
    wobble(ctx, r, pts, 0.4)
  }
  if (fonts) write(ctx, 'in a browser?', bx + 96, by + bh + 58, 44, -0.03)

  // ── 5. 이름 고르기 — 셋을 긋고 Realish 에 동그라미
  const nx = 92
  const ny = 940
  if (fonts) {
    write(ctx, 'names:', nx, ny, 44, -0.02, PENCIL)
    const names = ['typing room', 'keyfeel', 'switchlab']
    names.forEach((n, i) => {
      const y = ny + 54 + i * 48
      const w = write(ctx, n, nx + 20, y, 44, -0.01)
      pen(ctx, INK, 3)
      wobble(
        ctx,
        rt,
        [
          [nx + 12, y - 14],
          [nx + 28 + w, y - 18],
        ],
        1.2,
      )
    })
    const rw = write(ctx, 'Realish', nx + 30, ny + 240, 84, -0.04)
    pen(ctx, INK, 3.4)
    loop(ctx, rt, nx + 30 + rw / 2, ny + 216, rw / 2 + 28, 52, -2.2)
    write(ctx, 'real-ish!', nx + rw + 70, ny + 272, 38, -0.1, PENCIL)
  }

  // ── 6. 첫판 — 넣을 것 셋, 빼기로 한 것 하나
  const lx = 92
  const ly = 1268
  if (fonts) write(ctx, 'v1', lx, ly, 56, -0.03)
  pen(ctx, INK, 2.6)
  const todo = [
    ['type on a 3D board', true],
    ['real sound samples', true],
    ['A/B swap', true],
    ['checkout', false],
  ] as const
  todo.forEach(([t, keep], i) => {
    const x = lx + 80
    const y = ly + i * 44 - 8
    rect(ctx, r, x, y - 24, 24, 24, 0.8)
    if (keep)
      wobble(
        ctx,
        r,
        [
          [x + 4, y - 12],
          [x + 11, y - 3],
          [x + 28, y - 32],
        ],
        0.6,
      )
    else {
      wobble(
        ctx,
        r,
        [
          [x + 3, y - 21],
          [x + 21, y - 3],
        ],
        0.5,
      )
      wobble(
        ctx,
        r,
        [
          [x + 21, y - 21],
          [x + 3, y - 3],
        ],
        0.5,
      )
    }
    if (fonts) {
      const w = write(ctx, t, x + 40, y, 38, 0, keep ? INK : PENCIL)
      if (!keep) {
        pen(ctx, INK, 2.6)
        wobble(
          ctx,
          rt,
          [
            [x + 36, y - 12],
            [x + 48 + w, y - 15],
          ],
          1,
        )
        write(ctx, 'no shop.', x + 64 + w, y, 38, -0.04, INK)
      }
    }
  })

  // 커피 잔 자국 · 별표
  coffeeRing(ctx, r, 852, 1338, 84)
  pen(ctx, INK, 2.6)
  const st = [62 + 40, 1330] as const
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI
    wobble(
      ctx,
      r,
      [
        [st[0] - Math.cos(a) * 16, st[1] - Math.sin(a) * 16],
        [st[0] + Math.cos(a) * 16, st[1] + Math.sin(a) * 16],
      ],
      0.5,
    )
  }
}

const DRAW: Record<DeskSiteId, (ctx: CanvasRenderingContext2D, r: R, fonts: boolean) => void> = { realish }

/** 그 사이트의 장을 c 에 그린다. fonts = 손글씨 글꼴이 왔다(안 왔으면 그림만, 오면 다시 그린다) */
export function drawSitePage(c: HTMLCanvasElement, id: DeskSiteId, fonts: boolean) {
  c.width = NOTE_PX.w
  c.height = NOTE_PX.h
  const ctx = c.getContext('2d')!
  const r = rng(id.length * 7919 + id.charCodeAt(0))
  paper(ctx, c.width, c.height, r)
  DRAW[id](ctx, r, fonts)
}

/** 찢어 구겨 버린 장 — 이 노트의 종이(점 눈금)에 그리다 만 낙서 몇 줄과 굵게 그은 취소선. 반 크기 캔버스에 같은 장을 줄여 그린다 */
export function drawScrapPage(c: HTMLCanvasElement) {
  c.width = NOTE_PX.w / 2
  c.height = Math.round(NOTE_PX.h / 2)
  const ctx = c.getContext('2d')!
  ctx.scale(0.5, 0.5)
  const r = rng(1729)
  const { w, h } = NOTE_PX
  paper(ctx, w, h, r)
  // 그리다 만 줄들 — 글씨 대신 흐린 연필 획
  pen(ctx, PENCIL, 5)
  ctx.globalAlpha = 0.7
  for (let i = 0; i < 7; i++) {
    const y = 180 + i * 120 + r() * 30
    const x0 = 110 + r() * 60
    wobble(ctx, r, [[x0, y], [x0 + 260 + r() * 440, y + (r() - 0.5) * 16]], 6)
  }
  // 상자 하나와 화살표 — 버린 그림
  wobble(ctx, r, [[560, 980], [880, 990], [870, 1220], [570, 1210], [560, 980]], 5)
  wobble(ctx, r, [[300, 1100], [540, 1100]], 4)
  ctx.globalAlpha = 1
  // 볼펜으로 크게 그은 X 와 지그재그
  pen(ctx, INK, 7)
  wobble(ctx, r, [[120, 140], [900, 1300]], 10)
  wobble(ctx, r, [[880, 160], [140, 1260]], 10)
  wobble(ctx, r, [[140, 300], [820, 330], [160, 380], [800, 420], [180, 470]], 6)
}
