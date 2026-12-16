// 책장 오른쪽 — 단단한 보조 테이블 위의 3D 프린터(밤부랩 P1S, 실물 치수 38.9 × 38.9 × 45.8cm) · 그 위의 AMS(스풀 넷).
// 헤드와 갠트리는 XY, 베드와 출력물은 Z 방향으로 움직인다. 바인더는 별도 클릭 대상이다.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { DESK_COPY } from '@/lib/desk/copy'
import { canvas, FONT_MONO } from '@/lib/desk/canvas'
import { drawWood, tex } from '../textures'
import { SHELF_AT } from './shelf'
import { sleeveGeometry } from './organizer'
import { blob, mesh, std, type Kit } from './kit'

/** 보조 테이블 — 책장(폭 66) 오른쪽으로 한 뼘 띄워 벽에 붙인다 */
const TABLE = { x: SHELF_AT.x + 33 + 12 + 29, z: 25, w: 58, d: 46, h: 62, top: 4.5 }
/** 프린터 몸통 */
const P = { w: 38.9, d: 38.9, h: 45.8 }

/** 자리를 잡아 돌려준다 */
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => {
  o.position.set(x, y, z)
  return o
}

export function buildPrinter3d(kit: Kit) {
  const { root, keep, photo, blank, blobTex } = kit
  const group = new THREE.Group()

  // ── 보조 테이블 — 두꺼운 원목 상판 · 각진 강철 다리 · 아래 칸 ──────────────────────
  const oak = std('#ffffff', 0.5, 0, { map: blank.white, clearcoat: 0.3, clearcoatRoughness: 0.35 })
  photo(
    '/textures/oak_diff.webp',
    true,
    (t) => {
      oak.map = t
      oak.needsUpdate = true
    },
    { repeat: [0.45, 0.35], rotation: Math.PI / 2 },
    () => {
      oak.map = keep(tex(drawWood(512, 256, '#c79a6a', '#6e4626', 19)))
      oak.needsUpdate = true
    },
  )
  const steel = std('#1e1e20', 0.42, 0.65)
  const table = new THREE.Group()
  const { w: TW, d: TD, h: TH, top: TT } = TABLE
  const top = mesh(new RoundedBoxGeometry(TW, TT, TD, 3, 0.6), oak)
  top.position.y = TH - TT / 2
  table.add(top)
  const LEG = 4
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const leg = mesh(new THREE.BoxGeometry(LEG, TH - TT, LEG), steel)
      leg.position.set(sx * (TW / 2 - LEG / 2 - 1.5), (TH - TT) / 2, sz * (TD / 2 - LEG / 2 - 1.5))
      table.add(leg)
    }
  // 상판 밑 테두리 · 아래 칸 틀 — 흔들리지 않게 네 변을 다 묶는다
  for (const y of [TH - TT - 2.5, 13]) {
    for (const sz of [-1, 1]) {
      const rail = mesh(new THREE.BoxGeometry(TW - 3 - LEG * 2, 3, 2.4), steel)
      rail.position.set(0, y, sz * (TD / 2 - LEG / 2 - 1.5))
      table.add(rail)
    }
    for (const sx of [-1, 1]) {
      const rail = mesh(new THREE.BoxGeometry(2.4, 3, TD - 3 - LEG * 2), steel)
      rail.position.set(sx * (TW / 2 - LEG / 2 - 1.5), y, 0)
      table.add(rail)
    }
  }
  const shelfBoard = mesh(new THREE.BoxGeometry(TW - 3 - LEG * 2 + 1, 2, TD - 3 - LEG * 2 + 1), oak)
  shelfBoard.position.y = 15.5
  table.add(shelfBoard)

  // 필라멘트 스풀(지름 20cm · 폭 6.6cm) — 축은 x(옆으로 세운다). 아래 칸 셋 · 프린터 위 AMS 안 넷이 같은 꼴을 쓴다
  const flange = std('#2a2c30', 0.35, 0, { transparent: true, opacity: 0.92 })
  const hubMat = std('#111214', 0.6)
  const spoolGeo = {
    flange: new THREE.CylinderGeometry(10, 10, 0.6, 48),
    fil: new THREE.CylinderGeometry(8.7, 8.7, 5.4, 48),
    hub: new THREE.CircleGeometry(2.8, 24),
  }
  const makeSpool = (color: string) => {
    const spool = new THREE.Group()
    spool.add(mesh(spoolGeo.fil, std(color, 0.32, 0, { clearcoat: 0.4, clearcoatRoughness: 0.3 })))
    for (const s of [-1, 1]) {
      const f = mesh(spoolGeo.flange, flange)
      f.position.y = s * 3
      spool.add(f)
      const hub = mesh(spoolGeo.hub, hubMat, false, false)
      hub.rotation.x = (s * Math.PI) / 2
      hub.position.y = s * 3.31
      spool.add(hub)
    }
    spool.rotation.z = Math.PI / 2
    return spool
  }
  // 아래 칸 — 여분 스풀 셋
  ;(
    [
      ['#e2622b', -15],
      ['#e9e7e1', -6.4],
      ['#2f6f73', 2.2],
    ] as const
  ).forEach(([color, x], i) => {
    const spool = makeSpool(color)
    spool.rotation.x = (i - 1) * 0.12
    spool.position.set(x, 16.5 + 10, 1 - i * 1.5)
    table.add(spool)
  })
  const pick: THREE.Object3D[] = []
  // 스풀 오른쪽 — 두꺼운 도면 카탈로그(A4 링 바인더, 책등이 앞). 책등엔 꽂아 둔 이름표
  {
    const BT = 8.5
    const BH = 31.5
    const BD = 28.5
    const c = canvas(96, 352)
    const g = c.getContext('2d')!
    g.fillStyle = '#23364a'
    g.fillRect(0, 0, 96, 352)
    g.fillStyle = 'rgba(255,255,255,0.08)'
    g.fillRect(0, 0, 96, 6)
    g.fillRect(0, 346, 96, 6)
    // 이름표 꽂이
    g.fillStyle = '#efeae0'
    g.fillRect(14, 40, 68, 150)
    g.strokeStyle = 'rgba(0,0,0,0.25)'
    g.lineWidth = 2
    g.strokeRect(14, 40, 68, 150)
    g.save()
    g.translate(48, 115)
    g.rotate(-Math.PI / 2)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#1d2a38'
    g.font = `700 22px ${FONT_MONO}`
    g.fillText('DRAWINGS', 0, -10)
    g.font = `500 13px ${FONT_MONO}`
    g.fillText(DESK_COPY.catalog.ko + ' · VOL.1', 0, 14)
    g.restore()
    // 손가락 구멍
    g.fillStyle = '#121b25'
    g.beginPath()
    g.ellipse(48, 290, 12, 22, 0, 0, Math.PI * 2)
    g.fill()
    const cover = std('#23364a', 0.55)
    const spine = std('#ffffff', 0.5, 0, { map: keep(tex(c)) })
    const binder = mesh(new THREE.BoxGeometry(BT, BH, BD), [cover, cover, std('#e9e4d8', 0.8), cover, spine, cover])
    binder.position.set(12, 16.5 + BH / 2, 0.5)
    binder.rotation.y = -0.04
    binder.userData.action = 'catalog'
    pick.push(binder)
    table.add(binder)
  }
  table.add(at(blob(blobTex, TW + 14, TD + 14, 0.5), 0, 0.06, 1))

  // ── 프린터 ───────────────────────────────────────────────────────
  const printer = new THREE.Group()
  const body = std('#2b2d30', 0.48, 0.05)
  const trim = std('#1b1c1f', 0.38, 0.1)
  const glass = std('#1a1d21', 0.04, 0, { transparent: true, opacity: 0.23, depthWrite: false })
  const W = P.w
  const D = P.d
  const H = P.h
  const BASE = 6.3 // 앞 아래 띠(문 아래)
  const CAP = 4.6 // 앞 위 띠(화면)
  const SIDE = 1.6
  // 옆판 · 뒤판 · 바닥 — 모서리를 둥글린 판
  for (const s of [-1, 1]) {
    const side = mesh(new RoundedBoxGeometry(SIDE, H, D, 3, 0.7), body)
    side.position.set(s * (W / 2 - SIDE / 2), H / 2, 0)
    printer.add(side)
  }
  const back = mesh(new THREE.BoxGeometry(W - SIDE * 2, H, 1.2), body)
  back.position.set(0, H / 2, -D / 2 + 0.6)
  printer.add(back)
  const base = mesh(new RoundedBoxGeometry(W, BASE, D, 3, 0.7), body)
  base.position.y = BASE / 2
  printer.add(base)
  // 위 테 — 앞 띠(화면) · 뒤 띠. 옆은 옆판이 막는다
  const cap = mesh(new RoundedBoxGeometry(W, CAP, 2.4, 3, 0.6), body)
  cap.position.set(0, H - CAP / 2, D / 2 - 1.2)
  printer.add(cap)
  const capBack = mesh(new THREE.BoxGeometry(W - SIDE * 2, 2.2, 2.4), body)
  capBack.position.set(0, H - 1.1, -D / 2 + 1.2)
  printer.add(capBack)
  // 발
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const foot = mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.8, 16), trim)
      foot.position.set(sx * (W / 2 - 4), -0.4, sz * (D / 2 - 4))
      printer.add(foot)
    }
  printer.position.y = 0.8

  // 앞 유리문 — 가장자리는 검게 인쇄된 띠, 오른쪽에 세로 손잡이. 유리는 그림자를 드리우지 않는다(안이 보이게)
  const DOOR_H = H - BASE - CAP
  const door = mesh(new THREE.PlaneGeometry(W - 1.2, DOOR_H), glass, false, false)
  door.position.set(0, BASE + DOOR_H / 2, D / 2 + 0.05)
  door.renderOrder = 3
  printer.add(door)
  const band = 1.3
  for (const [w, h, x, y] of [
    [W - 1.2, band, 0, BASE + band / 2],
    [band, DOOR_H, -(W - 1.2) / 2 + band / 2, BASE + DOOR_H / 2],
    [band, DOOR_H, (W - 1.2) / 2 - band / 2, BASE + DOOR_H / 2],
  ]) {
    const b = mesh(new THREE.BoxGeometry(w, h, 0.25), trim)
    b.position.set(x, y, D / 2 + 0.1)
    printer.add(b)
  }
  const handle = mesh(new RoundedBoxGeometry(1.1, 13, 1.3, 2, 0.45), trim)
  handle.position.set(W / 2 - 3.4, BASE + DOOR_H * 0.55, D / 2 + 0.7)
  printer.add(handle)
  // 윗 유리 뚜껑
  const lid = mesh(new THREE.BoxGeometry(W - SIDE * 2, 0.4, D - 4.8), glass, false, false)
  lid.position.set(0, H - 0.4, -0.2)
  lid.renderOrder = 3
  printer.add(lid)

  let display: (n: number) => void
  // 앞 위 띠의 작은 화면(진행률 · 온도) · 아래 띠의 이름
  {
    const c = canvas(256, 128)
    const g = c.getContext('2d')!
    const screenMap = keep(tex(c))
    let last = -1
    display = (n) => {
      if (n === last) return
      last = n
      g.fillStyle = '#0d0f12'
      g.fillRect(0, 0, 256, 128)
      g.fillStyle = '#8fd16a'
      g.font = `600 40px ${FONT_MONO}`
      g.textBaseline = 'middle'
      g.fillText(n + '%', 18, 48)
      g.fillStyle = '#2a2e33'
      g.fillRect(18, 84, 220, 10)
      g.fillStyle = '#8fd16a'
      g.fillRect(18, 84, (220 * n) / 100, 10)
      g.fillStyle = '#9aa0a6'
      g.font = `500 20px ${FONT_MONO}`
      g.fillText('220°  55°', 130, 48)
      screenMap.needsUpdate = true
    }
    // 컴퓨터 화면과 같은 재질 구성(같은 셰이더) — 밤에도 스스로 빛난다
    const screenMat = new THREE.MeshPhysicalMaterial({
      color: '#0b0c0c',
      roughness: 0.12,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      emissive: '#ffffff',
      emissiveMap: screenMap,
      emissiveIntensity: 0.9,
      transparent: true,
    })
    const screen = mesh(new THREE.PlaneGeometry(6.4, 3.2), screenMat, false, false)
    screen.position.set(-W / 2 + 6.2, H - CAP / 2, D / 2 + 0.02)
    printer.add(screen)
    const n = canvas(256, 32)
    const ng = n.getContext('2d')!
    ng.fillStyle = '#2b2d30'
    ng.fillRect(0, 0, 256, 32)
    ng.fillStyle = '#c9cbce'
    ng.font = `600 22px ${FONT_MONO}`
    ng.textAlign = 'center'
    ng.textBaseline = 'middle'
    ng.fillText('bambulab', 128, 17)
    const name = mesh(new THREE.PlaneGeometry(8, 1), std('#ffffff', 0.45, 0, { map: keep(tex(n)) }), false, false)
    name.position.set(0, BASE / 2 - 0.2, D / 2 + 0.02)
    printer.add(name)
  }

  // ── 안 — 코어XY 갠트리 · 툴헤드 · 히트베드 · 출력 중인 정리대 ─────────────────
  const inner = std('#202226', 0.7)
  const rod = std('#c3c6ca', 0.28, 0.9)
  const carbon = std('#141416', 0.32, 0.2)
  const IW = W - SIDE * 2
  const ID = D - 2.4
  const floor = mesh(new THREE.PlaneGeometry(IW, ID), inner, false, true)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, BASE + 0.01, 0.4)
  printer.add(floor)
  // 갠트리 높이 · 툴헤드 자리 · 정리대
  const GY = H - 6.5
  const TX = -2.5
  const TZ = 1.5
  const HEAD_DROP = 9.2 // 캐리지 축에서 노즐 끝까지
  const rails: THREE.Object3D[] = []
  // 옆 Y 레일 · X 카본 봉
  for (const s of [-1, 1]) {
    const y = mesh(new THREE.CylinderGeometry(0.45, 0.45, ID - 2, 12), rod)
    y.rotation.x = Math.PI / 2
    y.position.set(s * (IW / 2 - 1.6), GY, 0.4)
    printer.add(y)
    const block = mesh(new THREE.BoxGeometry(2.6, 2.4, 3.4), trim)
    block.position.set(s * (IW / 2 - 1.6), GY, TZ)
    rails.push(block)
    printer.add(block)
  }
  const xRod = mesh(new THREE.CylinderGeometry(0.5, 0.5, IW - 3.2, 12), carbon)
  xRod.rotation.z = Math.PI / 2
  xRod.position.set(0, GY, TZ)
  rails.push(xRod)
  printer.add(xRod)
  // 툴헤드 — 어두운 몸통 · 밝은 앞 덮개 · 노즐
  const head = new THREE.Group()
  head.add(at(mesh(new RoundedBoxGeometry(6, 8, 6.4, 3, 0.9), trim), 0, -3.2, 0))
  head.add(at(mesh(new RoundedBoxGeometry(5.4, 6.6, 0.7, 3, 0.3), std('#d8d7d3', 0.45)), 0, -3.4, 3.3))
  const nozzle = mesh(new THREE.CylinderGeometry(0.15, 0.75, 1.6, 16), std('#c9a65a', 0.3, 0.9))
  nozzle.position.y = -HEAD_DROP + 0.8
  head.add(nozzle)
  head.position.set(TX, GY, TZ)
  printer.add(head)
  // Z 축 — 리드 스크루 셋(앞 둘 · 뒤 하나)
  for (const [x, z] of [
    [-IW / 2 + 3, ID / 2 - 6],
    [IW / 2 - 3, ID / 2 - 6],
    [0, -ID / 2 + 3],
  ]) {
    const screw = mesh(new THREE.CylinderGeometry(0.4, 0.4, GY - BASE - 3, 10), rod)
    screw.position.set(x, BASE + (GY - BASE - 3) / 2, z)
    printer.add(screw)
  }
  // 히트베드 · 텍스처 PEI 판(금빛)
  const bed = mesh(new THREE.BoxGeometry(27.5, 1.4, 27.5), std('#3a3d42', 0.4, 0.6))
  bed.position.z = 0.4
  printer.add(bed)
  const plate = mesh(new THREE.BoxGeometry(25.6, 0.25, 25.6), std('#a8814a', 0.55, 0.4))
  plate.position.z = 0.4
  printer.add(plate)
  // 방에서 보이는 크기에 맞춘 R3 슬리브 단면. 정밀 STL은 바인더를 열 때만 읽는다.
  const part = mesh(sleeveGeometry(1), std('#17191c', 0.4, 0.1, { emissive: '#24262a', emissiveIntensity: 0.5 }), false, false)
  part.position.z = 0.4
  printer.add(part)
  const moving = [head, ...rails, bed, plate, part]
  for (const obj of moving)
    obj.traverse((o) => {
      o.castShadow = false
    })
  // 앞 유리 안쪽 LED와 빌드 플레이트를 향하는 챔버 조명.
  const ledMaterial = std('#44484b', 0.5, 0, { emissive: '#eef7ff' })
  const led = mesh(new THREE.BoxGeometry(IW - 6, 0.55, 0.7), ledMaterial, false, false)
  led.position.set(0, H - CAP - 1.75, D / 2 - 2.7)
  const chamber = new THREE.SpotLight(0xeff7ff, 0, 39, Math.PI * 0.33, 0.78, 2)
  chamber.position.set(0, 39, 15)
  chamber.target.position.set(0, 23, -2)
  // 챔버 후면의 확산 반사. 상단은 밝고 바닥 쪽으로 갈수록 어두워진다.
  const wash = canvas(8, 128)
  const paint = wash.getContext('2d')!
  const falloff = paint.createLinearGradient(0, 0, 0, 128)
  falloff.addColorStop(0, '#b5d3f4')
  falloff.addColorStop(0.53, '#51657a')
  falloff.addColorStop(1, '#17191d')
  paint.fillStyle = falloff
  paint.fillRect(0, 0, 8, 128)
  const reflector = std('#24262b', 0.8, 0, { emissive: '#ffffff', emissiveMap: keep(tex(wash)) })
  const lining = mesh(new THREE.PlaneGeometry(IW, DOOR_H), reflector, false, false)
  lining.position.set(0, BASE + DOOR_H / 2, -D / 2 + 1.23)
  printer.add(led, chamber, chamber.target, lining)
  // 24초 타임랩스 뒤 주차. 베드가 내려간 만큼만 벽이 자라 노즐 높이는 고정된다.
  let time = 12
  function pose() {
    const t = Math.min(1, time / 24)
    const h = 9 * t
    const y = GY - HEAD_DROP - h
    plate.position.y = y - 0.125
    bed.position.y = y - 0.95
    part.position.y = y
    part.scale.y = Math.max(0.001, h)
    const angle = time * Math.PI * 1.25
    const park = THREE.MathUtils.smoothstep(time, 23.8, 24.5)
    const light = THREE.MathUtils.smoothstep(time, 0, 0.36) * (1 - THREE.MathUtils.smoothstep(time, 24.5, 25.3))
    ledMaterial.emissiveIntensity = light * 3
    chamber.intensity = light * 3300
    reflector.emissiveIntensity = light * 0.65
    head.position.x = THREE.MathUtils.lerp(5.81 * Math.tanh(5 * Math.cos(angle)) + 1.9 * Math.cos(angle), 12, park)
    head.position.z = THREE.MathUtils.lerp(0.4 + 1.9 * Math.sin(angle), -8, park)
    for (const rail of rails) rail.position.z = head.position.z
    display(Math.floor(t * 100))
  }
  pose()
  function step(dt: number) {
    time = (time + dt) % 27
    pose()
  }
  // ── AMS — 프린터 위에 얹은 자동 필라멘트 장치(약 36.5 × 28 × 23cm) ─────────────────
  // 어두운 아래 몸통(앞에 공급구 넷 · 불빛) 위로 연기 빛 투명 뚜껑, 그 안에 스풀 넷이 반쯤 잠겨 나란히 선다
  {
    const AW = 36.5
    const AD = 28
    const AB = 8.5 // 아래 몸통
    const AL = 14.5 // 뚜껑
    const ams = new THREE.Group()
    const base = mesh(new RoundedBoxGeometry(AW, AB, AD, 3, 0.8), body)
    base.position.y = AB / 2
    ams.add(base)
    // 몸통 위 테 — 뚜껑이 앉는 자리
    const rim = mesh(new RoundedBoxGeometry(AW, 0.9, AD, 2, 0.4), trim)
    rim.position.y = AB + 0.1
    ams.add(rim)
    const slotLed = std('#f4f1ea', 0.5, 0, { emissive: '#f4f1ea', emissiveIntensity: 0.8 })
    const GAP = 8.4
    const colors = ['#2c2d30', '#f0eee8', '#e2622b', '#3d7fb3']
    colors.forEach((c, i) => {
      const x = (i - 1.5) * GAP
      // 공급구 — 앞판의 어두운 홈 · 그 위 작은 불빛
      const slot = mesh(new RoundedBoxGeometry(5, 1.6, 0.4, 2, 0.3), std('#121315', 0.6), false, false)
      slot.position.set(x, AB * 0.42, AD / 2 + 0.05)
      ams.add(slot)
      const dot = mesh(new THREE.CircleGeometry(0.28, 12), slotLed, false, false)
      dot.position.set(x, AB * 0.42 + 1.7, AD / 2 + 0.03)
      ams.add(dot)
      // 스풀 — 아랫부분은 몸통 안 롤러에 잠긴다
      const spool = makeSpool(c)
      spool.scale.setScalar(0.96)
      spool.position.set(x, AB + 4.2, -0.6)
      ams.add(spool)
    })
    // 연기 빛 투명 뚜껑(앞 · 위가 다 비친다) · 앞 위 손잡이
    const lid = mesh(new RoundedBoxGeometry(AW - 0.6, AL, AD - 0.6, 3, 1.4), glass, false, false)
    lid.position.y = AB + 0.5 + AL / 2
    lid.renderOrder = 3
    ams.add(lid)
    const grip = mesh(new RoundedBoxGeometry(9, 0.8, 1.2, 2, 0.35), trim)
    grip.position.set(0, AB + 0.5 + AL - 1.2, AD / 2 - 0.4)
    ams.add(grip)
    // 발 — 프린터 유리 뚜껑 위에 앉는다
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const foot = mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.5, 12), trim)
        foot.position.set(sx * (AW / 2 - 3.5), -0.25, sz * (AD / 2 - 3.5))
        ams.add(foot)
      }
    ams.position.set(0, H + 0.5, -2)
    printer.add(ams)
    // PTFE 튜브 — AMS 뒤에서 나와 프린터 뒤 위로 들어간다
    const tube = new THREE.CatmullRomCurve3([
      new THREE.Vector3(10, H + 0.5 + AB * 0.5, -2 - AD / 2 + 0.2),
      new THREE.Vector3(12, H + 0.5 + AB * 0.4, -D / 2 - 2.2),
      new THREE.Vector3(12.5, H - 4, -D / 2 - 2),
      new THREE.Vector3(11, H - 8, -D / 2 - 0.6),
    ])
    printer.add(mesh(new THREE.TubeGeometry(tube, 32, 0.32, 8), std('#eeece6', 0.35)))
  }
  printer.add(at(blob(blobTex, W + 6, D + 6, 0.55), 0, -0.74, 0))

  printer.position.set(0, TH + 0.8, TD / 2 - D / 2 - 3.5)
  table.add(printer)
  // 본체, AMS와 바로 위 아이콘까지 같은 클릭 대상으로 잡는다.
  const printerAt = new THREE.Vector3(TABLE.x, TH + 80, TABLE.z)
  const targetMaterial = new THREE.MeshBasicMaterial({ visible: false })
  for (const [width, height, depth, y] of [
    [W, H, D, H / 2],
    [36, 23, 28, H + 11.5],
    [20, 20, 12, 79],
  ]) {
    const target = at(mesh(new THREE.BoxGeometry(width, height, depth), targetMaterial, false, false), 0, y, 0)
    target.userData.action = 'p1s'
    printer.add(target)
    pick.push(target)
  }
  table.position.set(TABLE.x, 0, TABLE.z)
  group.add(table)
  root.add(group)
  const bounds = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(TABLE.x, TH + 24, TABLE.z), new THREE.Vector3(41, 48, 42))
  return { pick, printerAt, moving, step, bounds, tagAt: new THREE.Vector3(TABLE.x + 12, 53, TABLE.z + 15) }
}
