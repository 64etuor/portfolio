// 책상 왼쪽 — 벽에 붙인 세로형 수납장(44 × 36 × 116cm), 그 위의 다이얼 전화기(누르면 내게 메일 쓰는 길).
// 수납장: 짙은 올리브 회색 칠 몸통 · 두꺼운 원목 상판 · 낮은 강철 다리. 아래는 문 하나 · 서랍 하나, 위는 트인 칸(천 수납함 둘).
// 전화기: 1960년대식 상아색 다이얼 전화 — 비스듬한 앞면의 투명 손가락 바퀴 · 받침 뿔 둘 · 수화기 · 꼬인 줄.
// 수납장 · 전화기 몸통은 움직이지 않는다(batchStatic 이 합친다). 수화기만 따로 — 누르면 벨이 울리듯 받침 위에서 떤다.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { canvas, FONT_MONO, FONT_SERIF } from '@/lib/desk/canvas'
import { drawWood, tex } from '../textures'
import { DESK_L } from './constants'
import { blob, mesh, rounded, std, type Kit } from './kit'

/** 수납장 — 책상 왼쪽 끝에서 한 뼘 띄워 벽에 붙인다 */
export const CABINET = { w: 44, d: 36, h: 116, x: DESK_L - 6 - 22, z: 18.5 }
/** 다리 높이 · 판 두께 · 상판 두께 */
const LEG_H = 9
const PANEL = 1.8
const TOP_T = 3

const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => {
  o.position.set(x, y, z)
  return o
}

export interface Phone {
  /** 누를 것(전화기 몸통 · 수화기) */
  pick: THREE.Object3D[]
  /** 받침 위에서 떠는 수화기 */
  handset: THREE.Object3D
  /** 이름표 자리 · 연락 카드가 붙을 자리 · 스탠드가 비출 곳(세계 좌표) */
  tagAt: THREE.Vector3
  cardAt: THREE.Vector3
  aimAt: THREE.Vector3
  /** 벨 — 누른 순간부터 잠깐 수화기가 떤다. 움직였으면 true */
  ring(): void
  step(dt: number, reduced: boolean): boolean
}

export interface NameCard {
  /** 누를 것(꽂이 · 명함 묶음) */
  pick: THREE.Object3D[]
  /** 맨 앞 명함 — 명함을 보면 꽂이에서 쑥 올라온다 */
  top: THREE.Object3D
  /** 이름표 자리 · 명함 카드가 붙을 자리 · 스탠드가 비출 곳(세계 좌표) */
  tagAt: THREE.Vector3
  cardAt: THREE.Vector3
  aimAt: THREE.Vector3
  /** 맨 앞 명함을 뽑아 든다(true) · 도로 꽂는다(false) */
  set(out: boolean): void
  step(dt: number, reduced: boolean): boolean
}

export function buildCabinet(kit: Kit): { phone: Phone; card: NameCard } {
  const { root, keep, photo, blank, blobTex } = kit
  const { w: W, d: D, h: H } = CABINET
  const cab = new THREE.Group()

  // ── 수납장 ───────────────────────────────────────────────
  const paint = std('#3d433d', 0.55, 0, { clearcoat: 0.15, clearcoatRoughness: 0.5 })
  const inner = std('#30352f', 0.75)
  const steel = std('#1e1e20', 0.42, 0.65)
  const oak = std('#ffffff', 0.5, 0, { map: blank.white, clearcoat: 0.3, clearcoatRoughness: 0.35 })
  photo(
    '/textures/oak_diff.webp',
    true,
    (t) => {
      oak.map = t
      oak.needsUpdate = true
    },
    { repeat: [0.32, 0.22], rotation: Math.PI / 2 },
    () => {
      oak.map = keep(tex(drawWood(512, 256, '#c79a6a', '#6e4626', 23)))
      oak.needsUpdate = true
    },
  )

  // 다리 — 짧은 각진 강철, 몸통 밑 테두리
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cab.add(at(mesh(new THREE.BoxGeometry(3, LEG_H, 3), steel), sx * (W / 2 - 3), LEG_H / 2, sz * (D / 2 - 3)))
  cab.add(at(mesh(new THREE.BoxGeometry(W - 3, 1.6, D - 3), steel), 0, LEG_H - 0.8, 0))

  const bodyY = LEG_H
  const bodyH = H - LEG_H - TOP_T
  // 옆판 둘 · 바닥 · 뒤판(트인 칸 안쪽이 보인다)
  for (const sx of [-1, 1]) cab.add(at(mesh(new RoundedBoxGeometry(PANEL, bodyH, D, 2, 0.3), paint), sx * (W / 2 - PANEL / 2), bodyY + bodyH / 2, 0))
  cab.add(at(mesh(new THREE.BoxGeometry(W - PANEL * 2, PANEL, D - 0.6), paint), 0, bodyY + PANEL / 2, 0))
  cab.add(at(mesh(new THREE.BoxGeometry(W - PANEL * 2, bodyH, 0.8), inner), 0, bodyY + bodyH / 2, -D / 2 + 0.4))
  // 칸막이 — 문 칸 / 서랍 / 트인 칸
  const DOOR_TOP = bodyY + 54
  const DRAWER_TOP = DOOR_TOP + 17
  for (const y of [DOOR_TOP, DRAWER_TOP]) cab.add(at(mesh(new THREE.BoxGeometry(W - PANEL * 2, PANEL, D - 1.2), paint), 0, y, 0.2))
  // 앞판 — 문 · 서랍(앞으로 살짝 나온 판, 틈은 그늘로 읽힌다)
  const front = (y0: number, y1: number) => {
    const h = y1 - y0 - 0.5
    const f = mesh(new RoundedBoxGeometry(W - PANEL * 2 - 0.5, h, 1.8, 2, 0.25), paint)
    return at(f, 0, y0 + 0.25 + h / 2, D / 2 - 0.6)
  }
  cab.add(front(bodyY + PANEL, DOOR_TOP))
  cab.add(front(DOOR_TOP, DRAWER_TOP))
  // 손잡이 — 가는 검은 막대(문은 세로, 서랍은 가로)
  const pull = std('#151516', 0.35, 0.7)
  const doorPull = mesh(new RoundedBoxGeometry(1.1, 16, 1.4, 2, 0.45), pull)
  cab.add(at(doorPull, W / 2 - PANEL - 4, DOOR_TOP - 12, D / 2 + 1))
  const drawerPull = mesh(new RoundedBoxGeometry(14, 1.1, 1.4, 2, 0.45), pull)
  cab.add(at(drawerPull, 0, (DOOR_TOP + DRAWER_TOP) / 2, D / 2 + 1))
  // 상판 — 두꺼운 원목, 사방으로 조금 나온다
  cab.add(at(mesh(new RoundedBoxGeometry(W + 1.6, TOP_T, D + 1.2, 3, 0.6), oak), 0, H - TOP_T / 2, 0.3))

  // 트인 칸 — 천 수납함 둘(손잡이 구멍은 짙은 타원)
  {
    const linen = std('#cfc6b4', 0.95, 0, { sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color('#e9e2d2') })
    const nicheH = H - TOP_T - DRAWER_TOP - PANEL / 2
    const BW = (W - PANEL * 2 - 2.4) / 2
    const BH = nicheH * 0.62
    ;[-1, 1].forEach((s, i) => {
      const box = mesh(new RoundedBoxGeometry(BW, BH, D - 7, 3, 1.1), linen)
      at(box, s * (BW / 2 + 0.6), DRAWER_TOP + PANEL / 2 + BH / 2, 0.8 - i * 0.6)
      box.rotation.y = (i ? -1 : 1) * 0.015
      cab.add(box)
      // 손잡이 구멍 — 가로로 긴 둥근 홈(안쪽 그늘)
      const hole = mesh(new THREE.ShapeGeometry(rounded(6.4, 1.5, 0.75), 6), std('#6f675a', 0.95), false, false)
      // 상자의 자식으로 — 살짝 돌린 상자의 앞면을 그대로 따른다
      box.add(at(hole, 0, BH * 0.22, (D - 7) / 2 + 0.03))
    })
  }
  cab.add(at(blob(blobTex, W + 14, D + 14, 0.5), 0, 0.06, 2))

  // ── 전화기 ───────────────────────────────────────────────
  const phone = new THREE.Group()
  const ivory = std('#ebe3d0', 0.32, 0, { clearcoat: 0.55, clearcoatRoughness: 0.22 })
  const dark = std('#26231f', 0.6)
  const chrome = std('#d8d8d8', 0.22, 1)
  const pickPhone: THREE.Object3D[] = []
  const put = <T extends THREE.Mesh>(m: T) => {
    pickPhone.push(m)
    return m
  }

  // 몸통 — 옆에서 본 꼴(앞이 비스듬히 낮다)을 폭만큼 밀어낸다. 꼴의 x = 앞뒤(z), y = 높이
  const BW = 19
  const prof = new THREE.Shape()
  prof.moveTo(-10, 0)
  prof.lineTo(10, 0)
  prof.quadraticCurveTo(11, 0, 10.6, 1.2)
  prof.lineTo(4.4, 9.2)
  prof.quadraticCurveTo(3.6, 10.2, 2.4, 10.2)
  prof.lineTo(-6.6, 10.2)
  prof.quadraticCurveTo(-8.2, 10.2, -8.8, 8.6)
  prof.lineTo(-10.8, 1.2)
  prof.quadraticCurveTo(-11, 0, -10, 0)
  const bodyGeo = new THREE.ExtrudeGeometry(prof, { depth: BW - 2.4, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 0.9, bevelSegments: 4, curveSegments: 10 })
  // 모서리 둥글림(bevelSize)이 꼴을 사방으로 0.9 키운다 — 밑면이 y = 0 에 오게 올린다
  bodyGeo.translate(0, 0.9, -(BW - 2.4) / 2)
  bodyGeo.rotateY(-Math.PI / 2)
  const body = put(mesh(bodyGeo, ivory))
  phone.add(body)
  // 고무 발 넷
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) phone.add(at(mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.4, 12), dark, false), sx * 7, -0.2, sz * 7.5))

  // 다이얼 — 비스듬한 앞면(앞 아래 (z 10.6, y 1.2) → 위 (z 4.4, y 9.2))의 가운데, 면에 붙인다
  {
    const a = new THREE.Vector2(10.6, 1.2)
    const b = new THREE.Vector2(4.4, 9.2)
    const mid = a.clone().add(b).multiplyScalar(0.5)
    const n = new THREE.Vector3(0, a.x - b.x, b.y - a.y).normalize() // 면의 바깥 법선(위 · 앞)
    const dial = new THREE.Group()
    dial.position.set(0, mid.y + 0.9, mid.x).addScaledVector(n, 1.0)
    dial.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)
    phone.add(dial)
    const R = 4.1
    const HOLE_R = 0.6
    const HOLE_AT = 3.05
    /** 숫자 1 의 자리(라디안, 반시계) — 2 시 방향에서 시작해 반시계로 30° 씩, 0 은 4 시 남짓 */
    const angle = (k: number) => ((60 + k * 30) * Math.PI) / 180
    // 숫자판(바퀴 아래) — 흰 고리에 숫자 · 가운데 이름표
    const S = 256
    const c = canvas(S, S)
    const g = c.getContext('2d')!
    g.fillStyle = '#f4f0e6'
    g.fillRect(0, 0, S, S)
    g.fillStyle = '#1d1b18'
    g.font = `600 ${S * 0.075}px ${FONT_MONO}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (let k = 0; k < 10; k++) {
      const t = angle(k)
      const rr = (HOLE_AT / R) * (S / 2)
      g.fillText(String((k + 1) % 10), S / 2 + Math.cos(t) * rr, S / 2 - Math.sin(t) * rr)
    }
    g.fillStyle = '#e7e0cf'
    g.beginPath()
    g.arc(S / 2, S / 2, S * 0.2, 0, Math.PI * 2)
    g.fill()
    g.strokeStyle = 'rgba(0,0,0,0.25)'
    g.lineWidth = 2
    g.stroke()
    g.fillStyle = '#9b3b2b'
    g.font = `600 ${S * 0.05}px ${FONT_MONO}`
    g.fillText('MAIL', S / 2, S / 2 - S * 0.04)
    g.fillStyle = '#3a3630'
    g.font = `500 ${S * 0.04}px ${FONT_MONO}`
    g.fillText('YANGHA', S / 2, S / 2 + S * 0.045)
    const cardTex = keep(tex(c))
    const plate = mesh(new THREE.CircleGeometry(R, 48), std('#ffffff', 0.5, 0, { map: cardTex }), false, true)
    dial.add(plate)
    // 손가락 바퀴 — 투명 플라스틱, 구멍 열
    const wheel = new THREE.Shape()
    wheel.absarc(0, 0, R + 0.2, 0, Math.PI * 2, false)
    for (let k = 0; k < 10; k++) {
      const t = angle(k)
      const h = new THREE.Path()
      h.absarc(Math.cos(t) * HOLE_AT, Math.sin(t) * HOLE_AT, HOLE_R, 0, Math.PI * 2, true)
      wheel.holes.push(h)
    }
    const hub = new THREE.Path()
    hub.absarc(0, 0, R * 0.38, 0, Math.PI * 2, true)
    wheel.holes.push(hub)
    const wheelGeo = new THREE.ExtrudeGeometry(wheel, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2, curveSegments: 24 })
    const clear = std('#f2f4f2', 0.08, 0, { transparent: true, opacity: 0.32, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.05 })
    const wheelMesh = mesh(wheelGeo, clear, false, false)
    wheelMesh.position.z = 0.12
    dial.add(wheelMesh)
    // 가운데 고정 — 크롬 고리
    dial.add(at(mesh(new THREE.TorusGeometry(R * 0.38, 0.12, 8, 40), chrome, false), 0, 0, 0.3))
    // 손가락 멈추개 — 0 지나 4~5 시 바깥의 크롬 갈고리
    const stopT = angle(9) - 0.42
    const stop = mesh(new RoundedBoxGeometry(0.35, 1.6, 0.6, 2, 0.12), chrome, false)
    stop.position.set(Math.cos(stopT) * (R + 0.15), Math.sin(stopT) * (R + 0.15), 0.45)
    stop.rotation.z = stopT
    dial.add(stop)
    // 다이얼 둘레의 얕은 턱
    dial.add(at(mesh(new THREE.TorusGeometry(R + 0.35, 0.18, 8, 48), ivory, false), 0, 0, -0.05))
  }

  // 받침 — 위판 양 끝의 뿔 둘, 그 사이 눌림 단추 둘
  const TOP_Y = 10.2 + 0.9 + 0.9 // 꼴의 윗면 + 올린 만큼 + 모서리 둥글림
  const CRADLE_Z = -2.2
  for (const sx of [-1, 1]) {
    const horn = put(mesh(new RoundedBoxGeometry(3.4, 3.2, 6.2, 3, 1.2), ivory))
    at(horn, sx * 6.2, TOP_Y + 1.1, CRADLE_Z)
    horn.rotation.z = sx * -0.12
    phone.add(horn)
  }
  for (const sx of [-1, 1]) phone.add(at(mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.9, 14), chrome, false), sx * 1.6, TOP_Y + 0.3, CRADLE_Z))

  // 수화기 — 가운데가 살짝 솟은 손잡이 · 양 끝의 귀대 · 입대(받침 뿔 바깥에 걸린다). 길이 ~22cm
  const handset = new THREE.Group()
  {
    const L = 11
    const bar = new THREE.CatmullRomCurve3([
      // 양 끝은 컵 안으로 들어가 끝난다(열린 관 끝이 보이지 않게)
      new THREE.Vector3(-(L - 0.6), -1.0, 0),
      new THREE.Vector3(-L * 0.62, 1.2, 0),
      new THREE.Vector3(0, 2.0, 0),
      new THREE.Vector3(L * 0.62, 1.2, 0),
      new THREE.Vector3(L - 0.6, -1.0, 0),
    ])
    const handle = put(mesh(new THREE.TubeGeometry(bar, 48, 1.25, 14), ivory))
    handle.scale.z = 1.25
    handset.add(handle)
    // 귀대 · 입대 — 아래로 벌어진 컵
    const cup = new THREE.LatheGeometry(
      [
        [0.01, 2.2],
        [1.4, 2.2],
        [2.1, 1.6],
        [2.7, 0.4],
        [2.75, 0],
        [0.01, 0],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      32,
    )
    for (const sx of [-1, 1]) {
      const c = put(mesh(cup, ivory))
      at(c, sx * (L - 0.6), -1.9, 0)
      c.rotation.z = sx * -0.18
      handset.add(c)
      // 컵 안쪽 — 구멍 난 짙은 판(귀대 · 입대 그물)
      const grille = mesh(new THREE.CircleGeometry(2.2, 28), dark, false, false)
      grille.rotation.x = Math.PI / 2
      at(grille, sx * (L - 0.6) - sx * 0.02, -1.92, 0)
      handset.add(grille)
    }
  }
  /** 받침 위 제자리 — 뿔 꼭대기에 얹힌다 */
  const HANDSET_REST = new THREE.Vector3(0, TOP_Y + 2.5, CRADLE_Z)
  handset.position.copy(HANDSET_REST)
  phone.add(handset)

  // 꼬인 줄 — 입대(오른쪽) 밑에서 상판으로 늘어졌다가 몸통 오른쪽 뒤로 들어간다
  {
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(10.6, TOP_Y + 0.8, CRADLE_Z),
      new THREE.Vector3(13.6, TOP_Y - 2.5, CRADLE_Z + 1.5),
      new THREE.Vector3(14.8, 2.4, CRADLE_Z + 5),
      new THREE.Vector3(13.4, 0.75, CRADLE_Z + 1),
      new THREE.Vector3(12.2, 0.75, -6),
      new THREE.Vector3(9.8, 2.2, -7.2),
    ])
    // 감긴 줄의 가운데 선(나선)을 바로 관으로 — 나선 점들로 곡선을 또 만들어 TubeGeometry 의 틀을 다시 구하면
    // 폰(CPU 4x)에서 ~20ms 가 든다. 관 단면의 축은 나선의 바깥 방향(줄이 감긴 반지름)을 그대로 쓴다
    const len = path.getLength()
    const turns = Math.round(len / 0.34)
    const N = turns * 8
    const RAD = 6
    const WIRE = 0.16
    const frames = path.computeFrenetFrames(N, false)
    const c = new Float32Array((N + 1) * 3)
    const out = new Float32Array((N + 1) * 3) // 나선의 바깥 방향(단위)
    const p = new THREE.Vector3()
    for (let i = 0; i <= N; i++) {
      const u = i / N
      path.getPointAt(u, p)
      const th = u * turns * Math.PI * 2
      // 끝 둘은 곧게(감기지 않은 줄) — 처음 · 끝 4% 는 반지름을 0 으로
      const r = 0.5 * Math.min(1, Math.min(u, 1 - u) / 0.04)
      const n = frames.normals[i]
      const b = frames.binormals[i]
      const ox = n.x * Math.cos(th) + b.x * Math.sin(th)
      const oy = n.y * Math.cos(th) + b.y * Math.sin(th)
      const oz = n.z * Math.cos(th) + b.z * Math.sin(th)
      c.set([p.x + ox * r, p.y + oy * r, p.z + oz * r], i * 3)
      out.set([ox, oy, oz], i * 3)
    }
    const pos = new Float32Array((N + 1) * RAD * 3)
    const nor = new Float32Array((N + 1) * RAD * 3)
    const t = new THREE.Vector3()
    const e1 = new THREE.Vector3()
    const e2 = new THREE.Vector3()
    for (let i = 0; i <= N; i++) {
      const a = Math.max(0, i - 1) * 3
      const z = Math.min(N, i + 1) * 3
      t.set(c[z] - c[a], c[z + 1] - c[a + 1], c[z + 2] - c[a + 2]).normalize()
      e1.set(out[i * 3], out[i * 3 + 1], out[i * 3 + 2])
      e1.addScaledVector(t, -e1.dot(t)).normalize()
      e2.crossVectors(t, e1)
      for (let k = 0; k < RAD; k++) {
        const ang = (k / RAD) * Math.PI * 2
        const nx = e1.x * Math.cos(ang) + e2.x * Math.sin(ang)
        const ny = e1.y * Math.cos(ang) + e2.y * Math.sin(ang)
        const nz = e1.z * Math.cos(ang) + e2.z * Math.sin(ang)
        const o = (i * RAD + k) * 3
        nor.set([nx, ny, nz], o)
        pos.set([c[i * 3] + nx * WIRE, c[i * 3 + 1] + ny * WIRE, c[i * 3 + 2] + nz * WIRE], o)
      }
    }
    const idx = new Uint16Array(N * RAD * 6)
    let q = 0
    for (let i = 0; i < N; i++)
      for (let k = 0; k < RAD; k++) {
        const a = i * RAD + k
        const b = i * RAD + ((k + 1) % RAD)
        const a2 = a + RAD
        const b2 = b + RAD
        idx.set([a, b, a2, b, b2, a2], q)
        q += 6
      }
    const coil = new THREE.BufferGeometry()
    coil.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    coil.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    coil.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((N + 1) * RAD * 2), 2))
    coil.setIndex(new THREE.BufferAttribute(idx, 1))
    phone.add(mesh(coil, ivory, true, true))
  }
  phone.add(at(blob(blobTex, 28, 26, 0.45), 1, 0.05, 0))

  // 상판 위 — 오른쪽 앞으로 · 방 쪽으로 조금 돌려 놓는다(다이얼이 보이게)
  phone.position.set(5.5, H + 0.02, 3.5)
  phone.rotation.y = 0.28
  cab.add(phone)
  // ── 명함 꽂이 ─────────────────────────────────────────────
  // 상판 왼쪽 앞 — 호두나무 토막에 홈을 내고 명함 묶음(9 × 5cm)을 비스듬히 세워 꽂았다. 맨 앞 한 장만 따로(뽑혀 올라온다)
  const hold = new THREE.Group()
  const pickCard: THREE.Object3D[] = []
  const LEAN = -0.26
  /** 맨 앞 명함 — 묶음 앞에 기대어 선 한 장(뽑으면 위로 · 앞으로 조금 기울며 올라온다) */
  const top = new THREE.Group()
  {
    const walnut = std('#5b3b26', 0.5, 0, { clearcoat: 0.35, clearcoatRoughness: 0.4 })
    const block = mesh(new RoundedBoxGeometry(11.4, 2.4, 4.6, 3, 0.5), walnut)
    hold.add(at(block, 0, 1.2, 0))
    pickCard.push(block)
    // 홈 — 윗면의 가는 어두운 틈(명함이 그 안으로 들어간다)
    hold.add(at(mesh(new THREE.BoxGeometry(9.6, 0.02, 0.9), std('#1f140c', 0.9), false, false), 0, 2.41, 0.1))
    hold.add(at(blob(blobTex, 16, 9, 0.4), 0, 0.03, 0))

    const lean = new THREE.Group()
    lean.position.set(0, 1.5, 0.1)
    lean.rotation.x = LEAN
    hold.add(lean)
    const paperMat = std('#f2efe7', 0.82)
    // 뒤의 묶음 — 열댓 장(두께 0.45). 위 가장자리에 장 사이 틈이 얇게 보이도록 위로 갈수록 살짝 어긋나 있다
    for (let i = 0; i < 3; i++) {
      const s = mesh(new THREE.BoxGeometry(9, 5, 0.15), paperMat)
      at(s, (i - 1) * 0.05, 2.5 - i * 0.04, -0.12 - i * 0.16)
      lean.add(s)
      pickCard.push(s)
    }
    // 앞면 — 이름 · 직함 · 주소. 방에선 작게 보이지만 다가가면 읽힌다
    const CW = 512
    const CH = Math.round((CW * 5) / 9)
    const c = canvas(CW, CH)
    const g = c.getContext('2d')!
    g.fillStyle = '#f6f3ec'
    g.fillRect(0, 0, CW, CH)
    g.fillStyle = '#1d1b18'
    g.textBaseline = 'alphabetic'
    g.font = `600 ${CH * 0.15}px ${FONT_SERIF}`
    g.fillText('YANGHA PARK', CW * 0.08, CH * 0.42)
    g.fillStyle = '#c2553a'
    g.fillRect(CW * 0.08, CH * 0.5, CW * 0.1, CH * 0.012)
    g.fillStyle = '#4a463f'
    g.font = `500 ${CH * 0.052}px ${FONT_MONO}`
    g.fillText('OPERATIONS PM · SYSTEMS BUILDER', CW * 0.08, CH * 0.62)
    g.fillStyle = '#6d685f'
    g.font = `400 ${CH * 0.048}px ${FONT_MONO}`
    g.fillText('yanghapark.com', CW * 0.08, CH * 0.86)
    const face = keep(tex(c))
    const card = mesh(new THREE.BoxGeometry(9, 5, 0.04), paperMat)
    card.position.y = 2.5
    top.add(card)
    const print = mesh(new THREE.PlaneGeometry(9, 5), std('#ffffff', 0.78, 0, { map: face }), false, true)
    print.position.set(0, 2.5, 0.021)
    top.add(print)
    top.position.z = 0.12
    lean.add(top)
    pickCard.push(card, print)
  }
  hold.position.set(-13, H + 0.02, 9.5)
  hold.rotation.y = 0.32
  cab.add(hold)

  cab.position.set(CABINET.x, 0, CABINET.z)
  root.add(cab)
  for (const m of pickPhone) m.userData.action = 'phone'
  for (const m of pickCard) m.userData.action = 'card'

  cab.updateMatrixWorld(true)
  const tagAt = phone.localToWorld(new THREE.Vector3(0, 24, 0))
  const cardAt = phone.localToWorld(new THREE.Vector3(10, 10, 0))
  const aimAt = phone.localToWorld(new THREE.Vector3(0, 8, 2))
  const cardTagAt = hold.localToWorld(new THREE.Vector3(0, 10.5, 0))
  const cardCardAt = hold.localToWorld(new THREE.Vector3(-4, 8, 0))
  const cardAimAt = hold.localToWorld(new THREE.Vector3(0, 3, 0))

  // 명함 — 뽑을 때 · 꽂을 때 임계 감쇠 용수철로(시작 · 끝이 부드럽고 넘치지 않는다). lift 0 = 꽂힘, 1 = 뽑혀 올라옴
  let lift = 0
  let liftV = 0
  let liftTo = 0
  const K = 13
  const placeTop = () => {
    top.position.set(0, lift * 3.4, 0.12 + lift * 0.9)
    top.rotation.x = lift * 0.2
  }

  // 벨 — 수화기가 받침 위에서 잘게 떨다 잦아든다(두 번 울림: 0.35s 씩, 사이 0.25s)
  let ringT = -1
  const RING = [0, 0.35, 0.6, 0.95]
  return {
    phone: {
      pick: pickPhone,
      handset,
      tagAt,
      cardAt,
      aimAt,
      ring() {
        ringT = 0
      },
      step(dt, reduced) {
        if (ringT < 0) return false
        ringT += dt
        const end = RING[3]
        if (reduced || ringT >= end) {
          ringT = -1
          handset.position.copy(HANDSET_REST)
          handset.rotation.set(0, 0, 0)
          return true
        }
        const on = (ringT >= RING[0] && ringT < RING[1]) || (ringT >= RING[2] && ringT < RING[3])
        const local = ringT < RING[1] ? ringT : ringT - RING[2]
        // 울리는 동안: 22Hz 로 떨되 시작 · 끝을 부드럽게(sin 창)
        const env = on ? Math.sin((Math.min(local, 0.35) / 0.35) * Math.PI) : 0
        const w = Math.sin(ringT * Math.PI * 2 * 22)
        handset.rotation.set(w * env * 0.035, 0, w * env * 0.02)
        handset.position.set(HANDSET_REST.x, HANDSET_REST.y + Math.abs(w) * env * 0.35, HANDSET_REST.z)
        return true
      },
    },
    card: {
      pick: pickCard,
      top,
      tagAt: cardTagAt,
      cardAt: cardCardAt,
      aimAt: cardAimAt,
      set(out) {
        liftTo = out ? 1 : 0
      },
      step(dt, reduced) {
        if (lift === liftTo && liftV === 0) return false
        if (reduced) {
          lift = liftTo
          liftV = 0
        } else {
          const h = Math.min(dt, 1 / 30)
          liftV += (K * K * (liftTo - lift) - 2 * K * liftV) * h
          lift += liftV * h
          if (Math.abs(liftTo - lift) < 1e-3 && Math.abs(liftV) < 1e-2) {
            lift = liftTo
            liftV = 0
          }
        }
        placeTop()
        return true
      },
    },
  }
}
