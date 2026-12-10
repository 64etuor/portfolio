import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { dampK } from './anim'

/**
 * 컴퓨터 턱의 조작부 — 필름을 다루는 단추는 화면 밖 어디에도 두지 않고 여기에만 둔다.
 * 테이프 데크처럼: 되감기 · 재생은 누르는 키(재생 키는 도는 동안 눌린 채로 걸려 있다가 멈추면 튀어 오른다),
 * 소리는 돌리는 다이얼(켜짐/꺼짐 자리로 돈다). 옆엔 상태 등(LED).
 */
export type KnobId = 'rewind' | 'play' | 'volume'

export interface Knobs {
  root: THREE.Group
  /** 누를 수 있는 몸통들(userData.knob = id) */
  pick: THREE.Object3D[]
  /** 필름 상태 — on: 필름이 돌아가는 화면인가 · paused · sound */
  setState(s: { on: boolean; paused: boolean; sound: boolean }): void
  /** 누름(키는 들어갔다 나오고, 다이얼은 돈다) */
  press(id: KnobId): void
  /** 포인터 · 키보드 포커스가 올라간 것(살짝 밝아진다) */
  setHover(id: KnobId | null): void
  step(dt: number, reduced: boolean): boolean
  dispose(): void
}

const R = 1.25
const H = 1.15
/** 누르는 키(cm) — 면에서 조금만 솟는다 */
const KW = 3.2
const KH = 2.3
const KD = 0.75
/** 키 · 다이얼 둘레의 틈(면에 파인 구멍처럼 보이는 어두운 테) */
const GAP = 0.22

/** 홈이 파인 원기둥 — 둘레를 따라 반지름이 번갈아 바뀐다(손끝이 걸리는 결) */
function knurledGeometry() {
  const seg = 48
  const prof: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(R + 0.25, 0),
    new THREE.Vector2(R + 0.25, 0.25),
    new THREE.Vector2(R, 0.4),
    new THREE.Vector2(R, H - 0.25),
    new THREE.Vector2(R - 0.2, H),
    new THREE.Vector2(0, H + 0.08),
  ]
  const geo = new THREE.LatheGeometry(prof, seg)
  const p = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const z = p.getZ(i)
    const y = p.getY(i)
    const r = Math.hypot(x, z)
    if (r < R - 0.05 || y < 0.4 || y > H - 0.25) continue
    const a = Math.atan2(z, x)
    const k = 1 - 0.045 * (0.5 + 0.5 * Math.cos(a * seg * 0.5))
    p.setX(i, x * k)
    p.setZ(i, z * k)
  }
  geo.computeVertexNormals()
  // 축을 앞(+z)으로
  geo.rotateX(Math.PI / 2)
  return geo
}

/** 키 윗면의 새긴 기호 */
function symbolTexture(sym: 'rewind' | 'play') {
  const s = 128
  const c = document.createElement('canvas')
  c.width = s
  c.height = Math.round((s * KH) / KW)
  const ctx = c.getContext('2d')!
  const w = c.width
  const h = c.height
  const draw = (fill: string, dy: number) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    const cy = h / 2 + dy
    const u = h * 0.16
    if (sym === 'rewind') {
      for (const ox of [-u * 0.95, u * 0.95]) {
        ctx.moveTo(w / 2 + ox + u, cy - u)
        ctx.lineTo(w / 2 + ox - u, cy)
        ctx.lineTo(w / 2 + ox + u, cy + u)
        ctx.closePath()
      }
      ctx.fill()
    } else {
      // ▶❚❚
      ctx.moveTo(w / 2 - u * 2.1, cy - u)
      ctx.lineTo(w / 2 - u * 0.4, cy)
      ctx.lineTo(w / 2 - u * 2.1, cy + u)
      ctx.closePath()
      ctx.fill()
      ctx.fillRect(w / 2 + u * 0.35, cy - u, u * 0.55, u * 2)
      ctx.fillRect(w / 2 + u * 1.3, cy - u, u * 0.55, u * 2)
    }
  }
  draw('rgba(255,255,255,0.5)', 1.5)
  draw('rgba(60,54,44,0.9)', 0)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function labelTexture(labels: string[], spacing: number) {
  const s = 8
  const w = Math.round(spacing * labels.length * 10 * s)
  const h = Math.round(1.6 * 10 * s)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 ${7.2 * s}px 'JetBrains Mono', ui-monospace, monospace`
  labels.forEach((t, i) => {
    const x = (i + 0.5) * spacing * 10 * s
    // 새김: 아래 턱의 밝은 선 + 어두운 글자
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.fillText(t, x, h / 2 + 0.7 * s)
    ctx.fillStyle = 'rgba(70,62,50,0.85)'
    ctx.fillText(t, x, h / 2)
  })
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

export function buildKnobs(spacing = 4.6): Knobs {
  const root = new THREE.Group()
  // ── 누르는 키 두 개(되감기 · 재생) — 턱에 뚫린 구멍에서 조금 솟아 있다(둘레엔 어두운 틈만)
  const keyGeo = new RoundedBoxGeometry(KW, KH, KD + 1, 3, 0.4)
  keyGeo.translate(0, 0, KD / 2 - 0.5)
  const keyBase = new THREE.MeshPhysicalMaterial({ color: '#d3cab7', roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 })
  const gapMat = new THREE.MeshStandardMaterial({ color: '#1d1a17', roughness: 0.95 })
  const roundRect = (w: number, h: number, r: number) => {
    const sh = new THREE.Shape()
    const x = -w / 2
    const y = -h / 2
    sh.moveTo(x + r, y)
    sh.lineTo(x + w - r, y)
    sh.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
    sh.lineTo(x + w, y + h - r)
    sh.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
    sh.lineTo(x + r, y + h)
    sh.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
    sh.lineTo(x, y + r)
    sh.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
    return sh
  }
  const keyGapGeo = new THREE.ShapeGeometry(roundRect(KW + GAP * 2, KH + GAP * 2, 0.4 + GAP), 8)

  type K = {
    id: KnobId
    move: THREE.Group
    body: THREE.Mesh
    mat: THREE.MeshPhysicalMaterial
    face?: THREE.MeshBasicMaterial
    angle: number
    goal: number
    push: number
    pushGoal: number
    latch: number
  }
  const symbols: THREE.Texture[] = []
  const keys: K[] = (['rewind', 'play'] as const).map((id, i) => {
    const move = new THREE.Group()
    const gap = new THREE.Mesh(keyGapGeo, gapMat)
    gap.position.set((i - 1) * spacing, 0, 0.012)
    gap.raycast = () => {}
    root.add(gap)
    move.position.set((i - 1) * spacing, 0, 0)
    const mat = keyBase.clone()
    const body = new THREE.Mesh(keyGeo, mat)
    body.castShadow = true
    body.userData.knob = id
    move.add(body)
    const tex = symbolTexture(id)
    symbols.push(tex)
    const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    const face = new THREE.Mesh(new THREE.PlaneGeometry(KW - 0.5, KH - 0.5), faceMat)
    face.position.z = KD + 0.01
    face.raycast = () => {}
    move.add(face)
    // 재생 키 윗머리의 가는 등 — 걸려 눌려 있는 동안 초록으로 켜진다
    const lampMat = new THREE.MeshBasicMaterial({ color: '#6fe39a', transparent: true, opacity: 0, depthWrite: false })
    if (id === 'play') {
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(KW - 1.3, 0.2), lampMat)
      lamp.position.set(0, KH / 2 - 0.42, KD + 0.02)
      lamp.raycast = () => {}
      move.add(lamp)
    }
    root.add(move)
    return { id, move, body, mat, face: lampMat, angle: 0, goal: 0, push: 0, pushGoal: 0, latch: 0 }
  })
  const KEY_UP = new THREE.Color('#d3cab7')
  const KEY_DOWN = new THREE.Color('#b9b09d')

  // ── 소리 다이얼
  const geo = knurledGeometry()
  const dial = new THREE.MeshPhysicalMaterial({ color: '#2a2724', roughness: 0.42, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.35 })
  const capGeo = new THREE.CircleGeometry(R - 0.32, 40)
  const capMat = new THREE.MeshPhysicalMaterial({ color: '#3a3632', roughness: 0.28, metalness: 0.6, clearcoat: 0.8 })
  const markGeo = new THREE.PlaneGeometry(0.16, R - 0.45)
  const markMat = new THREE.MeshBasicMaterial({ color: '#efe6d4' })
  // 다이얼은 면의 둥근 구멍에서 나온다 — 둘레엔 어두운 틈 하나, 그 바깥엔 눈금 점 둘(켜짐 · 꺼짐)
  const ringGeo = new THREE.CircleGeometry(R + 0.3 + GAP, 48)
  const ringMat = gapMat
  const dialG = new THREE.Group()
  dialG.position.x = spacing
  const ring = new THREE.Mesh(ringGeo, ringMat)
  ring.position.z = 0.012
  ring.raycast = () => {}
  dialG.add(ring)
  const tickGeo = new THREE.CircleGeometry(0.13, 12)
  const tickMat = new THREE.MeshBasicMaterial({ color: '#6b6357' })
  for (const a of [-0.7, -2.4]) {
    const t = new THREE.Mesh(tickGeo, tickMat)
    const rr = R + 0.95
    t.position.set(Math.cos(a + Math.PI / 2) * rr, Math.sin(a + Math.PI / 2) * rr, 0.014)
    t.raycast = () => {}
    dialG.add(t)
  }
  const spin = new THREE.Group()
  dialG.add(spin)
  const vMat = dial.clone()
  const vBody = new THREE.Mesh(geo, vMat)
  vBody.castShadow = true
  vBody.userData.knob = 'volume'
  spin.add(vBody)
  const cap = new THREE.Mesh(capGeo, capMat)
  cap.position.z = H + 0.1
  cap.raycast = () => {}
  spin.add(cap)
  const mark = new THREE.Mesh(markGeo, markMat)
  mark.position.set(0, (R - 0.45) / 2 + 0.2, H + 0.12)
  mark.raycast = () => {}
  spin.add(mark)
  root.add(dialG)
  const volume: K = { id: 'volume', move: spin, body: vBody, mat: vMat, angle: 0, goal: 0, push: 0, pushGoal: 0, latch: 0 }
  const all = [...keys, volume]

  // 새긴 글자 — 키 아래 PLAY, 다이얼 아래 VOL
  const labelTex = labelTexture(['REW', 'PLAY', 'VOL'], spacing)
  const label = new THREE.Mesh(new THREE.PlaneGeometry(spacing * 3, 1.6), new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false }))
  label.position.set(0, -R - 1.45, 0.03)
  label.raycast = () => {}
  root.add(label)

  // 상태 등 — 돌아가면 초록, 멈추면 호박색, 필름 밖이면 꺼짐
  // 면에 박힌 작은 창 — 겉으로 솟지 않는다
  const ledMat = new THREE.MeshStandardMaterial({ color: '#3a3833', emissive: '#000000', roughness: 0.25 })
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), ledMat)
  led.position.set(spacing * 1.5 + 0.6, R + 0.2, 0.016)
  led.raycast = () => {}
  root.add(led)

  const LED_ON = new THREE.Color('#58e08a')
  const LED_PAUSE = new THREE.Color('#ffb648')
  const ledGoal = new THREE.Color('#000000')
  let hover: KnobId | null = null
  const VOL_ON = -0.7
  const VOL_OFF = -2.4
  volume.angle = volume.goal = VOL_ON
  const play = keys[1]

  return {
    root,
    pick: all.map((k) => k.body),
    setState(s) {
      // 재생 키는 필름이 도는 동안 눌린 채 걸려 있다
      play.latch = s.on && !s.paused ? 1 : 0
      volume.goal = s.sound ? VOL_ON : VOL_OFF
      if (!s.on) ledGoal.set('#000000')
      else ledGoal.copy(s.paused ? LED_PAUSE : LED_ON)
    },
    press(id) {
      const k = all.find((x) => x.id === id)!
      if (id === 'volume') return
      k.pushGoal = 1
    },
    setHover(id) {
      hover = id
    },
    step(dt, reduced) {
      let moving = false
      const ease = (rate: number) => (reduced ? 1 : dampK(rate, dt))
      for (const k of keys) {
        // 누름: 끝까지 들어갔다가(0.6cm) 걸림 자리(0.35cm) 또는 제자리로
        if (k.pushGoal > 0 && k.push > 0.95) k.pushGoal = 0
        const p0 = k.push
        k.push += (k.pushGoal - k.push) * ease(30)
        const l0 = k.angle
        k.angle += (k.latch - k.angle) * ease(18)
        if (Math.abs(k.push - p0) > 1e-4 || Math.abs(k.angle - l0) > 1e-4) moving = true
        k.move.position.z = -Math.max(0.55 * k.push, 0.35 * k.angle)
        // 걸려 눌린 키는 우물 속 그늘에 들어가 어둡고, 윗머리 등이 켜진다(정면에서도 눌림이 보이게)
        k.mat.color.copy(KEY_UP).lerp(KEY_DOWN, k.angle)
        if (k.face) k.face.opacity = k.angle
      }
      {
        const a0 = volume.angle
        volume.angle += (volume.goal - volume.angle) * ease(10)
        if (Math.abs(volume.goal - volume.angle) < 1e-3) volume.angle = volume.goal
        if (Math.abs(volume.angle - a0) > 1e-5) moving = true
        spin.rotation.z = volume.angle
      }
      for (const k of all) {
        const glow = hover === k.id ? 0.09 : 0
        const e = k.mat.emissiveIntensity
        k.mat.emissive.set('#ffd9a0')
        k.mat.emissiveIntensity += (glow - k.mat.emissiveIntensity) * ease(12)
        if (Math.abs(k.mat.emissiveIntensity - e) > 1e-4) moving = true
      }
      const before = ledMat.emissive.getHex()
      ledMat.emissive.lerp(ledGoal, ease(8))
      ledMat.emissiveIntensity = 2.2
      if (ledMat.emissive.getHex() !== before) moving = true
      return moving
    },
    dispose() {
      geo.dispose()
      keyGeo.dispose()
      keyGapGeo.dispose()
      tickGeo.dispose()
      tickMat.dispose()
      gapMat.dispose()
      capGeo.dispose()
      markGeo.dispose()
      ringGeo.dispose()
      labelTex.dispose()
      symbols.forEach((t) => t.dispose())
      dial.dispose()
      keyBase.dispose()
      for (const k of all) k.mat.dispose()
    },
  }
}
