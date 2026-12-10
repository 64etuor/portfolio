import * as THREE from 'three'

/**
 * 컴퓨터 턱의 다이얼 — 필름을 다루는 단추는 화면 밖 어디에도 두지 않고 이 세 개만 쓴다.
 *  되감기(누르면 한 바퀴 거꾸로 돈다) · 재생/멈춤(누를 때마다 딸깍 1/4 바퀴) · 소리(켜짐/꺼짐 자리로 돈다).
 * 홈이 파인 다이얼 몸통 + 윗면 표시선, 아래엔 새긴 글자, 옆엔 상태 등(LED).
 */
export type KnobId = 'rewind' | 'play' | 'volume'
export const KNOB_IDS: KnobId[] = ['rewind', 'play', 'volume']

export interface Knobs {
  root: THREE.Group
  /** 누를 수 있는 몸통들(userData.knob = id) */
  pick: THREE.Object3D[]
  /** 필름 상태 — on: 필름이 돌아가는 화면인가 · paused · sound */
  setState(s: { on: boolean; paused: boolean; sound: boolean }): void
  /** 누름(눌렸다 튀어 오름 + 그 다이얼의 동작) */
  press(id: KnobId): void
  /** 포인터 · 키보드 포커스가 올라간 다이얼(살짝 밝아진다) */
  setHover(id: KnobId | null): void
  step(dt: number, reduced: boolean): boolean
  dispose(): void
}

const R = 1.5
const H = 1.7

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

export function buildKnobs(spacing = 5.2): Knobs {
  const root = new THREE.Group()
  const geo = knurledGeometry()
  const dial = new THREE.MeshPhysicalMaterial({ color: '#2a2724', roughness: 0.42, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.35 })
  const capGeo = new THREE.CircleGeometry(R - 0.32, 40)
  const capMat = new THREE.MeshPhysicalMaterial({ color: '#3a3632', roughness: 0.28, metalness: 0.6, clearcoat: 0.8 })
  const markGeo = new THREE.PlaneGeometry(0.16, R - 0.45)
  const markMat = new THREE.MeshBasicMaterial({ color: '#efe6d4' })
  const ringGeo = new THREE.RingGeometry(R + 0.35, R + 0.6, 48)
  const ringMat = new THREE.MeshStandardMaterial({ color: '#8f8676', roughness: 0.6, metalness: 0.3 })

  type K = { id: KnobId; spin: THREE.Group; body: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; angle: number; goal: number; push: number; pushGoal: number }
  const knobs: K[] = KNOB_IDS.map((id, i) => {
    const g = new THREE.Group()
    g.position.x = (i - 1) * spacing
    // 다이얼이 앉은 금속 테
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.position.z = 0.02
    g.add(ring)
    const spin = new THREE.Group()
    g.add(spin)
    const mat = dial.clone()
    const body = new THREE.Mesh(geo, mat)
    body.castShadow = true
    body.userData.knob = id
    spin.add(body)
    const cap = new THREE.Mesh(capGeo, capMat)
    cap.position.z = H + 0.1
    cap.raycast = () => {}
    spin.add(cap)
    const mark = new THREE.Mesh(markGeo, markMat)
    mark.position.set(0, (R - 0.45) / 2 + 0.2, H + 0.12)
    mark.raycast = () => {}
    spin.add(mark)
    root.add(g)
    return { id, spin, body, mat, angle: 0, goal: 0, push: 0, pushGoal: 0 }
  })

  // 다이얼 아래 새긴 글자
  const labelTex = labelTexture(['◀◀', '▶ ❚❚', 'VOL'], spacing)
  const label = new THREE.Mesh(new THREE.PlaneGeometry(spacing * 3, 1.6), new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false }))
  label.position.set(0, -R - 1.45, 0.03)
  label.raycast = () => {}
  root.add(label)

  // 상태 등 — 돌아가면 초록, 멈추면 호박색, 필름 밖이면 꺼짐
  const ledMat = new THREE.MeshStandardMaterial({ color: '#2a2a26', emissive: '#000000', roughness: 0.3 })
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 10), ledMat)
  led.scale.z = 0.5
  led.position.set(spacing * 1.5 + 1.2, 0.9, 0.1)
  led.raycast = () => {}
  root.add(led)

  const LED_ON = new THREE.Color('#58e08a')
  const LED_PAUSE = new THREE.Color('#ffb648')
  const ledGoal = new THREE.Color('#000000')
  let hover: KnobId | null = null
  let state = { on: false, paused: false, sound: true }
  const VOL_ON = -0.7
  const VOL_OFF = -2.4
  knobs[2].angle = knobs[2].goal = VOL_ON

  const byId = (id: KnobId) => knobs.find((k) => k.id === id)!

  return {
    root,
    pick: knobs.map((k) => k.body),
    setState(s) {
      const playFlip = s.paused !== state.paused
      state = { ...s }
      if (playFlip) byId('play').goal -= Math.PI / 2
      byId('volume').goal = s.sound ? VOL_ON : VOL_OFF
      if (!s.on) ledGoal.set('#000000')
      else ledGoal.copy(s.paused ? LED_PAUSE : LED_ON)
    },
    press(id) {
      const k = byId(id)
      k.pushGoal = 1
      if (id === 'rewind') k.goal += Math.PI * 2
    },
    setHover(id) {
      hover = id
    },
    step(dt, reduced) {
      let moving = false
      const a = reduced ? 1 : 1 - Math.exp(-dt * 10)
      for (const k of knobs) {
        // 누름: 0.12s 들어갔다가 돌아온다
        if (k.pushGoal > 0 && k.push > 0.95) k.pushGoal = 0
        const p0 = k.push
        k.push += (k.pushGoal - k.push) * (reduced ? 1 : 1 - Math.exp(-dt * 28))
        const a0 = k.angle
        k.angle += (k.goal - k.angle) * a
        if (Math.abs(k.goal - k.angle) < 1e-3) k.angle = k.goal
        if (Math.abs(k.angle - a0) > 1e-5 || Math.abs(k.push - p0) > 1e-4) moving = true
        k.spin.rotation.z = k.angle
        k.spin.position.z = -0.45 * k.push
        const glow = hover === k.id ? 0.09 : 0
        const e = k.mat.emissiveIntensity
        k.mat.emissive.set('#ffd9a0')
        k.mat.emissiveIntensity += (glow - k.mat.emissiveIntensity) * (reduced ? 1 : 1 - Math.exp(-dt * 12))
        if (Math.abs(k.mat.emissiveIntensity - e) > 1e-4) moving = true
      }
      const before = ledMat.emissive.getHex()
      ledMat.emissive.lerp(ledGoal, reduced ? 1 : 1 - Math.exp(-dt * 8))
      ledMat.emissiveIntensity = 2.2
      if (ledMat.emissive.getHex() !== before) moving = true
      return moving
    },
    dispose() {
      geo.dispose()
      capGeo.dispose()
      markGeo.dispose()
      ringGeo.dispose()
      labelTex.dispose()
      dial.dispose()
      for (const k of knobs) k.mat.dispose()
    },
  }
}
