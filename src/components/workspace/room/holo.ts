// 홀로그램 투영기(스킬) — 클립보드 앞 책상 위. 처음엔 원판만 켜져 있고, 클립보드(iframe 의 /skills)에서 영역을 고르면
// 그 영역 장면들의 스틸이 원판 위에 곡면 고리로 떠오른다(페이지가 TV_HOLO 로 알린다). 작업을 고르면 그 장이 앞으로 돈다.
// 실제 /skills 페이지의 클립보드 옆 투영기(components/skills/SkillHolo)와 같은 물건 · 같은 규칙이다.
import * as THREE from 'three'
import { stillUrl, type StillLocale } from '@/lib/desk/stills'
import { mesh, std, type Kit } from './kit'

/** 고리 — 반지름 · 장 높이 · 장이 차지하는 호의 비율(나머지는 틈) · 원판 위로 떠 있는 높이(cm) */
const R = 10
const CARD_H = 6.2
const FILL = 0.84
const LIFT = 17
/** 도는 빠르기(rad/s) — 페이지의 투영기(11°/s)와 같다 · 고른 장으로 돌아가는 감쇠(1/s) · 떠오르는 빠르기(1/s) */
const SPIN = (11 * Math.PI) / 180
const SEEK = 5.5
const RISE = 3.2
const TEAL = new THREE.Color('#7fe6ff')
/** 고리 반지름 — 다가갈 때 클립보드 옆에 함께 담을 폭 */
export const HOLO_R = R

export interface HoloItem {
  file: string
  /** 고른 영역의 작업인가(아니면 고리를 채우려 빌려 온 다른 영역 장 — 흐리게) */
  own: boolean
}

interface Card {
  file: string
  own: boolean
  theta: number
  mesh: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>
  edge: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>
}

export function buildHolo(kit: Kit, at: { x: number; z: number }) {
  const { onDesk } = kit
  const group = new THREE.Group()
  const loader = new THREE.TextureLoader()

  // ── 원판(투영기) ─────────────────────────────────────────
  const base = mesh(new THREE.CylinderGeometry(6, 6.5, 1.2, 64), std('#1b2125', 0.32, 0.85))
  base.position.y = 0.6
  group.add(base)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.14, 8, 96), new THREE.MeshBasicMaterial({ color: TEAL, toneMapped: false }))
  rim.rotation.x = -Math.PI / 2
  rim.position.y = 1.22
  group.add(rim)
  const lens = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), new THREE.MeshBasicMaterial({ color: '#bff4ff', toneMapped: false }))
  lens.rotation.x = -Math.PI / 2
  lens.position.y = 1.23
  group.add(lens)

  // ── 빛기둥 — 원판에서 고리로 퍼진다(더하기 섞기, 깊이 안 씀). 장면이 떠 있을 때만 ──────────
  const beamH = LIFT - CARD_H / 2 - 1.2
  const beamMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.96, 2.1, beamH, 48, 1, true), beamMat)
  beam.position.y = 1.2 + beamH / 2
  group.add(beam)

  const ring = new THREE.Group()
  ring.position.y = LIFT
  group.add(ring)

  let cards: Card[] = []
  let locale: StillLocale = 'ko'
  let focus: number | null = null
  let angle = 0
  /** 떠오른 정도(0 꺼짐 ⇄ 1 다 떠오름) — 장면 묶음이 바뀌면 0 에서 다시 */
  let shown = 0
  let target = 0

  function loadStill(c: Card) {
    const want = `${c.file}.${locale}`
    loader.load(stillUrl(c.file, locale), (t) => {
      // 그 사이 장이 바뀌었거나 언어가 바뀌었으면 버린다
      if (!cards.includes(c) || `${c.file}.${locale}` !== want) return t.dispose()
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      c.mesh.material.map?.dispose()
      c.mesh.material.map = t
      c.mesh.material.color.set(c.own ? '#ffffff' : '#9fb4b8')
      c.mesh.material.needsUpdate = true
    })
  }

  function clear() {
    for (const c of cards) {
      ring.remove(c.mesh)
      c.mesh.geometry.dispose()
      c.mesh.material.map?.dispose()
      c.mesh.material.dispose()
      c.edge.geometry.dispose()
      c.edge.material.dispose()
    }
    cards = []
  }

  /** 클립보드에서 고른 장면들 — 같은 묶음이면 앞으로 세울 장만 바꾼다 */
  function setItems(items: HoloItem[], nextFocus: number | null) {
    focus = nextFocus != null && nextFocus < items.length ? nextFocus : null
    const same = items.length === cards.length && items.every((it, i) => it.file === cards[i].file && it.own === cards[i].own)
    if (same) return
    clear()
    const gap = (Math.PI * 2) / Math.max(items.length, 1)
    const arc = gap * FILL
    cards = items.map((it, i) => {
      const geo = new THREE.CylinderGeometry(R, R, CARD_H, 24, 1, true, i * gap - arc / 2, arc)
      const mat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
      const m = new THREE.Mesh(geo, mat)
      m.renderOrder = 3
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }))
      m.add(edge)
      ring.add(m)
      return { file: it.file, own: it.own, theta: i * gap, mesh: m, edge }
    })
    for (const c of cards) loadStill(c)
    angle = 0
    shown = 0
    target = cards.length ? 1 : 0
  }

  function setLocale(next: StillLocale) {
    if (next === locale) return
    locale = next
    for (const c of cards) loadStill(c)
  }

  // ── 그리기 — 앞(+z, 보는 쪽)을 향한 장일수록 밝고, 뒤편 장은 빛 틀만. 떠오를 땐 아래에서 올라온다 ──────────
  function paint() {
    ring.rotation.y = angle
    ring.position.y = LIFT - (1 - shown) * 2
    beamMat.opacity = 0.11 * shown
    for (const c of cards) {
      const front = Math.max(0, Math.cos(c.theta + angle))
      const dim = c.own ? 1 : 0.5
      c.mesh.material.opacity = (0.1 + 0.88 * front) * dim * shown
      c.edge.material.opacity = (0.3 + 0.65 * front) * dim * shown
    }
  }
  paint()

  /** dt 만큼 민다 — 움직였으면 true(엔진이 다시 그린다) */
  function step(dt: number, reduced: boolean): boolean {
    const a0 = angle
    const s0 = shown
    shown = reduced ? target : target + (shown - target) * Math.exp(-RISE * dt)
    if (Math.abs(shown - target) < 0.002) shown = target
    if (cards.length) {
      if (focus != null) {
        const th = cards[focus].theta
        const goal = -th + Math.PI * 2 * Math.round((angle + th) / (Math.PI * 2))
        angle = reduced ? goal : goal + (angle - goal) * Math.exp(-SEEK * dt)
      } else if (!reduced) angle -= SPIN * dt
    }
    if (Math.abs(angle - a0) < 1e-5 && Math.abs(shown - s0) < 1e-4) return false
    paint()
    return true
  }

  onDesk(group, at.x, at.z, 0)
  group.traverse((o) => (o.castShadow = false))
  base.castShadow = true
  /** 앞(+z)에 선 장의 가운데(세계 좌표) · 높이(cm) — 「장면 열기」로 파고들 자리. 떠 있는 장이 없으면 null */
  function frontCard(): { center: THREE.Vector3; h: number } | null {
    if (!cards.length) return null
    group.updateWorldMatrix(true, false)
    return { center: group.localToWorld(new THREE.Vector3(0, LIFT, R)), h: CARD_H }
  }

  return { group, pickables: [base], step, setItems, setLocale, frontCard }
}
