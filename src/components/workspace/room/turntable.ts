// 책장 위 턴테이블 — 누르면 판이 돌기 시작하고, 톤암이 들려 판 가장자리로 건너가 내려앉으면 음악이 흐른다.
// 다시 누르면 바늘이 들리며 소리가 끊기고, 팔은 제자리로 돌아가고, 판은 천천히 멈춘다.
//
// 판(10인치): 결 방향 이방성(anisotropy)으로 실제 레코드처럼 빛이 바퀴살 모양으로 선다 — 판이 돌아도 빛은 제자리,
// 가운데 라벨만 돈다. 곡 사이 홈(조금 더 매끈한 띠)은 거칠기 지도로. 라벨 · 결 · 거칠기는 캔버스 하나씩.
// 단위 cm, 자기 좌표: 받침 바닥 가운데가 원점, +z 앞.
import * as THREE from 'three'
import { canvas, FONT_MONO, FONT_SERIF } from '@/lib/desk/canvas'
import { tex } from '../textures'
import { clamp01, easeInOut, smooth } from '../anim'
import { blob, mesh, rounded, std, type Kit } from './kit'

/** 받침 */
const W = 38
const D = 29
const FOOT = 1.2
const BODY = 4.4
const BEVEL = 0.3
const TOP = FOOT + BODY + BEVEL * 2
/** 플래터 · 판 — 받침 위 왼쪽, 판은 10인치 */
const CX = -4.2
const CZ = 0.6
const R_PLATTER = 13.3
const PLATTER_H = 1.5
const R_VINYL = 12.7
const VINYL_H = 0.18
const R_LABEL = 4.4
const VINYL_TOP = TOP + 0.3 + PLATTER_H + VINYL_H
/** 톤암 — 받침 오른쪽 뒤의 축, 축에서 바늘까지 L. 쉴 땐 앞(+z)을 향한다 */
const PX = 12.6
const PZ = -8.5
const L = 19.8
const ARM_Y = VINYL_TOP + 1.42
/** 바늘이 내려앉을 반지름(첫 곡의 들머리) */
const R_DROP = 12.05
/** 들어 올린 높이(라디안 — 바늘 끝이 ~1cm 뜬다) */
const LIFT = 0.055

/** 33⅓ rpm (rad/s) · 돌기 시작 · 멈출 때의 시간 상수(초) — 벨트 구동처럼 오르고, 판의 관성으로 천천히 선다 */
const OMEGA = (2 * Math.PI * (100 / 3)) / 60
const SPIN_UP = 0.32
const SPIN_DOWN = 0.85
/** 팔: 들기 · 건너가기 · 내려앉기(초) */
const T_LIFT = 0.32
const T_SWING = 1.05
const T_LOWER = 0.5

export interface Turntable {
  root: THREE.Group
  /** 누를 것들 */
  pick: THREE.Object3D[]
  /** 움직이는 것들(합치지 않는다) */
  moving: THREE.Object3D[]
  /** 판 둘레 — 돌기만 할 때 엔진이 이 둘레만 다시 그린다 */
  disc: THREE.Object3D
  /** 이름표 자리(세계 좌표 — 짓고 나서 엔진이 자리를 잡은 뒤 채운다) */
  tagAt: THREE.Vector3
  /** 켜기 · 끄기 */
  set(on: boolean): void
  /** 움직임 없이 바로 그 상태로 — 다른 페이지에서 음악이 흐르던 채로 작업실로 돌아오면 판이 이미 돌고 바늘이 앉아 있다 */
  snap(on: boolean): void
  readonly on: boolean
  /** 바늘이 판 위에 내려앉아 있다(소리를 낼 때) */
  readonly needleDown: boolean
  /** arm = 팔이 움직였다(그림자까지 다시) · spin = 판만 돌았다(판 둘레만) */
  step(dt: number, reduced: boolean): { arm: boolean; spin: boolean }
}

/** 판의 색(라벨 포함) · 거칠기 · 결 방향 지도 */
function vinylMaps(keep: Kit['keep']) {
  const N = 1024
  const c = N / 2
  const rL = (R_LABEL / R_VINYL) * c
  // 곡 사이 홈 — 반지름 비율(판 가장자리 = 1)
  const gaps = [0.93, 0.8, 0.69, 0.585, 0.5]
  const lead = 0.975
  const runout = 0.43

  // 색: 거의 검정, 홈 띠는 조금 더 깊게 · 라벨
  const col = canvas(N, N)
  const g = col.getContext('2d')!
  g.fillStyle = '#0b0b0d'
  g.fillRect(0, 0, N, N)
  for (const k of gaps) {
    g.strokeStyle = '#060607'
    g.lineWidth = 3
    g.beginPath()
    g.arc(c, c, k * c, 0, Math.PI * 2)
    g.stroke()
  }
  // 라벨 — 위 절반은 주황, 아래 절반은 크림(날씨별 선곡). 홈 · 결은 둥글어 돌아도 그대로 보인다 —
  // 방 전체를 볼 때 판이 도는 것은 두 빛깔로 갈린 라벨이 돌아가는 것으로 읽힌다(글자는 거기선 몇 화소뿐이다)
  g.fillStyle = '#efe5d0'
  g.beginPath()
  g.arc(c, c, rL, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#d0623a'
  g.beginPath()
  g.arc(c, c, rL, Math.PI, Math.PI * 2)
  g.closePath()
  g.fill()
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#fbf3e6'
  g.font = `600 ${Math.round(rL * 0.2)}px ${FONT_SERIF}`
  g.fillText('Seoul FM', c, c - rL * 0.42)
  g.font = `500 ${Math.round(rL * 0.085)}px ${FONT_MONO}`
  g.fillText('WEATHER CUTS', c, c - rL * 0.2)
  g.fillStyle = '#1f1b17'
  g.font = `600 ${Math.round(rL * 0.095)}px ${FONT_MONO}`
  g.fillText('SIDE A', c, c + rL * 0.26)
  g.font = `500 ${Math.round(rL * 0.08)}px ${FONT_MONO}`
  g.fillText('33⅓ RPM · STEREO', c, c + rL * 0.46)
  // 가운데 구멍 둘레
  g.fillStyle = '#2a2622'
  g.beginPath()
  g.arc(c, c, rL * 0.07, 0, Math.PI * 2)
  g.fill()

  // 거칠기(G) · 결 방향(RG = 방향, B = 세기)
  const M = 512
  const m = M / 2
  const rough = canvas(M, M)
  const aniso = canvas(M, M)
  const rg = rough.getContext('2d')!
  const ag = aniso.getContext('2d')!
  const ri = rg.createImageData(M, M)
  const ai = ag.createImageData(M, M)
  // 반지름마다 미세한 결(소리골이 촘촘한 곳 · 성긴 곳) — 반지름의 1차원 잡음
  const ripple = new Float32Array(M)
  let s = 11
  for (let i = 0; i < M; i++) ripple[i] = (s = (s * 16807) % 2147483647) / 2147483647
  const label = R_LABEL / R_VINYL
  for (let y = 0; y < M; y++) {
    for (let x = 0; x < M; x++) {
      const dx = (x + 0.5 - m) / m
      const dy = (y + 0.5 - m) / m
      const r = Math.sqrt(dx * dx + dy * dy)
      const o = (y * M + x) * 4
      let rv: number
      let strength: number
      if (r < label) {
        rv = 0.72
        strength = 0
      } else {
        const fine = ripple[Math.min(M - 1, Math.floor(r * M * 0.9))]
        // 화소마다 도는 곳이라 닫힘(some) 없이 센다
        let inGap = false
        for (let i = 0; i < gaps.length && !inGap; i++) inGap = Math.abs(r - gaps[i]) < 0.006
        const mirror = r > lead || r < runout
        rv = inGap || mirror ? 0.16 : 0.3 + fine * 0.08
        strength = inGap || mirror ? 0.35 : 0.92
      }
      ri.data[o] = ri.data[o + 1] = ri.data[o + 2] = Math.round(rv * 255)
      ri.data[o + 3] = 255
      // 결 방향 = 둘레(접선) 방향 — 탄젠트 공간(u, v). 판 텍스처는 v 가 위로 가니 y 를 뒤집는다
      const tx = r > 0 ? dy / r : 1
      const ty = r > 0 ? dx / r : 0
      ai.data[o] = Math.round((tx * 0.5 + 0.5) * 255)
      ai.data[o + 1] = Math.round((ty * 0.5 + 0.5) * 255)
      ai.data[o + 2] = Math.round(strength * 255)
      ai.data[o + 3] = 255
    }
  }
  rg.putImageData(ri, 0, 0)
  ag.putImageData(ai, 0, 0)
  return { map: keep(tex(col)), roughnessMap: keep(tex(rough, false)), anisotropyMap: keep(tex(aniso, false, undefined, 1)) }
}

/** 플래터 테두리의 결(가로로 긁힌 알루미늄) */
function brushed(keep: Kit['keep']) {
  const c = canvas(512, 32)
  const g = c.getContext('2d')!
  g.fillStyle = '#b9bcbf'
  g.fillRect(0, 0, 512, 32)
  let s = 3
  for (let i = 0; i < 260; i++) {
    s = (s * 16807) % 2147483647
    const y = (s / 2147483647) * 32
    s = (s * 16807) % 2147483647
    const a = (s / 2147483647) * 0.16
    g.fillStyle = i % 2 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 0.8})`
    g.fillRect(0, y, 512, 0.6)
  }
  return keep(tex(c))
}

export function buildTurntable(kit: Kit): Turntable {
  const { keep, blobTex } = kit
  const root = new THREE.Group()
  const pick: THREE.Object3D[] = []
  const add = <T extends THREE.Object3D>(o: T, parent: THREE.Object3D = root, pickable = true) => {
    parent.add(o)
    if (pickable) pick.push(o)
    return o
  }

  // ── 받침 ─────────────────────────────────────────────
  const lacquer = std('#ebe5d8', 0.42, 0, { clearcoat: 0.55, clearcoatRoughness: 0.32 })
  const rubber = std('#1d1d1f', 0.85)
  const plinthGeo = new THREE.ExtrudeGeometry(rounded(W, D, 1.4), { depth: BODY, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 3, curveSegments: 10 })
  plinthGeo.rotateX(-Math.PI / 2)
  const plinth = add(mesh(plinthGeo, lacquer))
  plinth.position.y = FOOT + BEVEL
  const footGeo = new THREE.CylinderGeometry(1.7, 1.9, FOOT, 20)
  for (const [x, z] of [
    [-W / 2 + 3, -D / 2 + 3],
    [W / 2 - 3, -D / 2 + 3],
    [-W / 2 + 3, D / 2 - 3],
    [W / 2 - 3, D / 2 - 3],
  ]) {
    const f = add(mesh(footGeo, rubber))
    f.position.set(x, FOOT / 2, z)
  }
  // 시작 단추 · 불빛(앞 왼쪽)
  const steel = std('#c9ccd0', 0.28, 1)
  const button = add(mesh(new THREE.CylinderGeometry(1.0, 1.05, 0.4, 28), steel))
  button.position.set(-15.8, TOP + 0.2, 11.6)
  const ledMat = new THREE.MeshStandardMaterial({ color: '#3a2a22', roughness: 0.3, emissive: '#ff8a3d', emissiveIntensity: 0 })
  const led = add(mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 16), ledMat, false))
  led.position.set(-13.6, TOP + 0.08, 12.4)

  // ── 플래터 · 판(함께 돈다) ──────────────────────────────
  const disc = new THREE.Group()
  disc.position.set(CX, TOP + 0.3, CZ)
  root.add(disc)
  const alu = std('#ffffff', 0.34, 1, { map: brushed(keep) })
  const platter = add(mesh(new THREE.CylinderGeometry(R_PLATTER, R_PLATTER - 0.15, PLATTER_H, 96, 1), alu), disc)
  platter.position.y = PLATTER_H / 2
  const maps = vinylMaps(keep)
  const vinylMat = std('#ffffff', 1, 0, { ...maps, anisotropy: 0.9, specularIntensity: 0.9 }) as THREE.MeshPhysicalMaterial
  const top = add(mesh(new THREE.CircleGeometry(R_VINYL, 128), vinylMat, false, true), disc)
  top.rotation.x = -Math.PI / 2
  top.position.y = PLATTER_H + VINYL_H
  const edge = add(mesh(new THREE.CylinderGeometry(R_VINYL, R_VINYL, VINYL_H, 128, 1, true), std('#0c0c0e', 0.35), false), disc)
  edge.position.y = PLATTER_H + VINYL_H / 2
  const chrome = std('#e8e9eb', 0.16, 1)
  const spindle = add(mesh(new THREE.CylinderGeometry(0.34, 0.36, 1.3, 16), chrome), disc)
  spindle.position.y = PLATTER_H + VINYL_H + 0.65

  // ── 톤암 ─────────────────────────────────────────────
  const dark = std('#26272a', 0.38, 0.6)
  const base = add(mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.6, 40), steel))
  base.position.set(PX, TOP + 0.3, PZ)
  const tower = add(mesh(new THREE.CylinderGeometry(0.95, 1.05, ARM_Y - TOP - 0.4, 24), dark))
  tower.position.set(PX, (ARM_Y + TOP) / 2 - 0.2, PZ)
  // 팔걸이 — 쉬는 자리의 팔 아래
  const restZ = PZ + L - 6.8
  const rest = add(mesh(new THREE.CylinderGeometry(0.3, 0.34, ARM_Y - TOP - 0.3, 12), dark))
  rest.position.set(PX, (ARM_Y + TOP) / 2 - 0.15, restZ)
  const cup = add(mesh(new THREE.BoxGeometry(1.0, 0.35, 0.5), rubber))
  cup.position.set(PX, ARM_Y - 0.4, restZ)
  // 큐 레버
  const cue = add(mesh(new THREE.CylinderGeometry(0.25, 0.25, 2.2, 10), steel))
  cue.position.set(PX + 3.4, TOP + 1.1, PZ + 2.2)
  const cueKnob = add(mesh(new THREE.BoxGeometry(0.6, 0.5, 1.8), dark))
  cueKnob.position.set(PX + 3.4, TOP + 2.3, PZ + 2.8)

  const yaw = new THREE.Group()
  yaw.position.set(PX, ARM_Y, PZ)
  root.add(yaw)
  const pitch = new THREE.Group()
  yaw.add(pitch)
  const gimbal = add(mesh(new THREE.BoxGeometry(1.7, 1.5, 1.7), dark), pitch)
  gimbal.position.y = 0.05
  const tubeLen = L - 2.2 + 3
  const tube = add(mesh(new THREE.CylinderGeometry(0.22, 0.22, tubeLen, 14), chrome), pitch)
  tube.rotation.x = Math.PI / 2
  tube.position.z = -3 + tubeLen / 2
  const weight = add(mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.4, 28), dark), pitch)
  weight.rotation.x = Math.PI / 2
  weight.position.z = -4.6
  const shell = add(mesh(new THREE.BoxGeometry(1.5, 0.22, 3.1), dark), pitch)
  shell.position.set(0, -0.4, L - 1.15)
  const cart = add(mesh(new THREE.BoxGeometry(1.05, 0.78, 1.9), std('#d0623a', 0.45)), pitch)
  cart.position.set(0, -0.92, L - 0.75)
  const stylus = add(mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.16, 6), chrome, false), pitch)
  stylus.position.set(0, -1.38, L - 0.05)
  const finger = add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.4, 8), chrome, false), pitch)
  finger.rotation.z = Math.PI / 2
  finger.position.set(1.35, -0.4, L - 1.7)

  // 받침 밑 그늘(선반 위)
  const shade = blob(blobTex, W + 8, D + 6, 0.38)
  shade.position.y = 0.05
  root.add(shade)

  // 바늘이 R_DROP 에 닿는 팔의 각(음수 = 판 쪽으로) — 이분법
  let lo = -Math.PI / 2
  let hi = 0
  for (let i = 0; i < 40; i++) {
    const a = (lo + hi) / 2
    const d = Math.hypot(PX + L * Math.sin(a) - CX, PZ + L * Math.cos(a) - CZ)
    if (d > R_DROP) hi = a
    else lo = a
  }
  const PLAY = (lo + hi) / 2
  for (const o of pick) o.traverse((x) => (x.userData.action = 'music'))

  // ── 움직임 ───────────────────────────────────────────
  let on = false
  let omega = 0
  /** 팔의 각(0 쉼 → 1 판 위) · 들린 정도(0 내려앉음 → 1 들림) */
  let k = 0
  let h = 0
  let from = 0
  let to = 0
  let p = 1

  return {
    root,
    pick,
    moving: [disc, yaw, led],
    disc,
    tagAt: new THREE.Vector3(),
    get on() {
      return on
    },
    get needleDown() {
      return on && p >= 1 && k === 1 && h === 0
    },
    set(v) {
      if (v === on) return
      on = v
      from = k
      to = v ? 1 : 0
      p = 0
      ledMat.emissiveIntensity = v ? 2.4 : 0
      ledMat.color.set(v ? '#ff9a52' : '#3a2a22')
    },
    snap(v) {
      on = v
      from = to = k = v ? 1 : 0
      p = 1
      h = 0
      omega = v ? OMEGA : 0
      ledMat.emissiveIntensity = v ? 2.4 : 0
      ledMat.color.set(v ? '#ff9a52' : '#3a2a22')
      yaw.rotation.y = PLAY * k
      pitch.rotation.x = 0
    },
    step(dt, reduced) {
      let arm = false
      if (reduced) {
        // 움직임 줄이기 — 팔은 바로 그 자리로, 판은 돌지 않는다
        if (p < 1 || h !== 0) {
          p = 1
          k = to
          h = 0
          arm = true
        }
        if (omega !== 0) {
          omega = 0
          disc.rotation.y = 0
        }
      } else {
        if (p < 1) {
          // 먼저 든다 → 건너간다
          if (h < 1) h = Math.min(1, h + dt / T_LIFT)
          else {
            p = Math.min(1, p + dt / T_SWING)
            k = from + (to - from) * easeInOut(p)
          }
          arm = true
        } else if (h > 0) {
          // 다 건너갔으면 천천히 내려앉는다
          h = Math.max(0, h - dt / T_LOWER)
          arm = true
        }
        const goal = on ? OMEGA : 0
        omega += (goal - omega) * (1 - Math.exp(-dt / (on ? SPIN_UP : SPIN_DOWN)))
        if (!on && omega < 0.02) omega = 0
        if (omega > 0) disc.rotation.y = (disc.rotation.y - omega * dt) % (Math.PI * 2)
      }
      if (arm) {
        yaw.rotation.y = PLAY * k
        // 들 때는 빠르게 · 내려앉을 땐 마지막에 사뿐히(smooth)
        pitch.rotation.x = -LIFT * smooth(clamp01(h))
      }
      return { arm, spin: omega > 0 }
    },
  }
}
