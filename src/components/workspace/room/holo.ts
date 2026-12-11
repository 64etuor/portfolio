// 홀로그램 투영기(스킬) — 클립보드 앞 책상 위. 원판에서 빛기둥이 올라가고, 영역마다 대표 장면의 스틸이 곡면 고리로 떠서 돈다.
// 실제 /skills 페이지의 클립보드 옆 투영기(components/skills/SkillHolo)와 같은 물건이다.
// 누르면 클립보드로 다가가고(클립보드 영역의 pickable), 실제 페이지가 켜지면 화면을 가리지 않게 숨는다(extras).
import * as THREE from 'three'
import { SKILL_AREAS } from '@/components/gallery/data'
import { stillUrl, type StillLocale } from '@/lib/desk/stills'
import { mesh, std, type Kit } from './kit'

/** 고리 — 반지름 · 장 높이 · 장이 차지하는 호의 비율(나머지는 틈) · 원판 위로 떠 있는 높이(cm) */
const R = 12.5
const CARD_H = 7.8
const FILL = 0.84
const LIFT = 15
/** 도는 빠르기(rad/s) — 페이지의 투영기(11°/s)와 같다 */
const SPIN = (11 * Math.PI) / 180
const TEAL = new THREE.Color('#7fe6ff')

/** 영역마다 첫 작업 하나 + 남는 자리는 둘째 작업으로 — 여섯 장 */
function pickFiles(): string[] {
  const firsts = SKILL_AREAS.map((a) => a.cards[0]?.file).filter(Boolean) as string[]
  const seconds = SKILL_AREAS.map((a) => a.cards[1]?.file).filter(Boolean) as string[]
  return [...firsts, ...seconds].slice(0, 6)
}

export function buildHolo(kit: Kit, at: { x: number; z: number }) {
  const { keep, onDesk } = kit
  const group = new THREE.Group()
  const loader = new THREE.TextureLoader()

  // ── 원판(투영기) ─────────────────────────────────────────
  const base = mesh(new THREE.CylinderGeometry(7.4, 8, 1.4, 64), std('#1b2125', 0.32, 0.85))
  base.position.y = 0.65
  group.add(base)
  const rim = mesh(new THREE.TorusGeometry(6.5, 0.16, 8, 96), new THREE.MeshBasicMaterial({ color: TEAL, toneMapped: false }), false, false)
  rim.rotation.x = -Math.PI / 2
  rim.position.y = 1.42
  group.add(rim)
  const lens = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshBasicMaterial({ color: '#bff4ff', toneMapped: false }))
  lens.rotation.x = -Math.PI / 2
  lens.position.y = 1.43
  group.add(lens)

  // ── 빛기둥 — 원판에서 고리로 퍼진다(더하기 섞기, 깊이 안 씀) ──────────
  const beamMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.96, 2.6, LIFT - CARD_H / 2 - 1.4, 48, 1, true), beamMat)
  beam.position.y = 1.4 + (LIFT - CARD_H / 2 - 1.4) / 2
  group.add(beam)

  // ── 고리 — 장마다 원통 조각(곡면 화면). 원통의 u 는 θ 를 따라 왼→오른쪽이라 앞에서 보면 뒤집히지 않는다 ──
  const ring = new THREE.Group()
  ring.position.y = LIFT
  group.add(ring)
  const files = pickFiles()
  const gap = (Math.PI * 2) / files.length
  const arc = gap * FILL
  const cards = files.map((file, i) => {
    const mat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
    const geo = new THREE.CylinderGeometry(R, R, CARD_H, 24, 1, true, i * gap - arc / 2, arc)
    const card = new THREE.Mesh(geo, mat)
    card.renderOrder = 3
    // 테두리 — 위 · 아래 호와 양 끝 세로선
    const edge = new THREE.LineSegments(
      keep(new THREE.EdgesGeometry(geo, 30)),
      new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }),
    )
    card.add(edge)
    ring.add(card)
    return { file, card, mat, edge: edge.material as THREE.LineBasicMaterial, theta: i * gap }
  })

  // 장면 스틸 — 언어가 바뀌면 그 언어 사진으로
  let locale: StillLocale | null = null
  function setLocale(next: StillLocale) {
    if (next === locale) return
    locale = next
    for (const c of cards) {
      const want = next
      loader.load(stillUrl(c.file, next), (t) => {
        if (locale !== want) return t.dispose()
        keep(t)
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = 8
        c.mat.map?.dispose()
        c.mat.map = t
        c.mat.color.set('#ffffff')
        c.mat.needsUpdate = true
      })
    }
  }

  // ── 돌기 — 앞(+z, 보는 쪽)을 향한 장일수록 밝고, 뒤편 장은 빛 틀만 ──────────
  let angle = 0
  function paint() {
    ring.rotation.y = angle
    for (const c of cards) {
      const f = Math.cos(c.theta + angle)
      const front = Math.max(0, f)
      c.mat.opacity = 0.1 + 0.88 * front
      c.edge.opacity = 0.3 + 0.65 * front
    }
  }
  paint()
  /** dt 만큼 돌린다 — 엔진이 둘러보는 동안(김과 같은 박자로) 민다 */
  function step(dt: number) {
    angle -= SPIN * dt
    paint()
  }

  onDesk(group, at.x, at.z, 0)
  group.traverse((o) => {
    o.castShadow = false
  })
  base.castShadow = true
  return { group, pickables: [base, ...cards.map((c) => c.card)], step, setLocale }
}
