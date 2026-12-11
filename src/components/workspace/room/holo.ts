// 홀로그램 투영기(스킬) — 클립보드 오른쪽 책상 위. 처음엔 원판만 켜져 있고, 클립보드(iframe 의 /skills)에서 영역을 고르면
// 그 영역 장면들의 스틸이 원판 위에 곡면 고리로 떠올라 돈다(페이지가 TV_HOLO 로 알린다).
// 작업을 고르면 그 장이 앞으로 돈 뒤 — 고리는 가라앉으며 사라지고, 고른 장 하나만 위로 오르며 곡면이 펴지고 커진다.
// 다 커지면 그 자리에 실제 장면 페이지(iframe, CSS3D 층)가 켜져 스틸에서 재생으로 스며든다.
// 다른 작업을 고르면 재생이 스틸로 돌아가고 장이 내려앉은 뒤 다음 장이 오른다. 고른 걸 풀면 고리가 다시 떠서 돈다.
import * as THREE from 'three'
import { CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js'
import { stillUrl, type StillLocale } from '@/lib/desk/stills'
import { TV_FRAME_NAME } from '@/lib/tv-embed'
import { holeMesh, mesh, std, type Kit } from './kit'

/** 고리 — 반지름 · 장 높이 · 장이 차지하는 호의 비율(나머지는 틈) · 원판 위로 떠 있는 높이(cm) */
const R = 10
const CARD_H = 6.2
const FILL = 0.84
const LIFT = 17
/** 도는 빠르기(rad/s) — 페이지의 투영기(11°/s)와 같다 · 고른 장으로 돌아가는 감쇠(1/s) · 떠오르는 빠르기(1/s) · 고리가 사라지고 돌아오는 빠르기(1/s) */
const SPIN = (11 * Math.PI) / 180
const SEEK = 5.5
const RISE = 3.2
const RING_FADE = 4
const TEAL = new THREE.Color('#7fe6ff')
/** 커진 장 — 높이 · 폭(16:10) · 가운데 높이(아랫변 = 고리 아랫변 자리) · 고리 가운데에서 앞으로 나온 거리(cm) · 곡면 가로 나눔 */
const POP_H = 15
const POP_W = POP_H * 1.6
const POP_Y = LIFT - CARD_H / 2 + POP_H / 2
const POP_Z = R * 0.5
const SEG = 28
/** 뜨기 전 고리가 그 장 앞에 다 섰다고 보는 각(rad) */
const SETTLED = 0.035
/** 재생 화면(iframe) 크기(px, 16:10) · 불러온 뒤 첫 그림이 앉기를 기다리는 시간(ms) · 스틸 → 재생 스며드는 · 재생 → 스틸 걷히는 빠르기(1/s) */
const LIVE_W = 960
const LIVE_H = 600
const LIVE_SETTLE_MS = 700
const LIVE_IN = 3.5
const LIVE_OUT = 9
/** 다가갈 때 클립보드 옆에 함께 담을 반폭(고리 · 커진 장 중 넓은 쪽) */
export const HOLO_HALF_W = Math.max(R, POP_W / 2)

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

export interface HoloItem {
  file: string
  /** /s/<slug> — 커진 장에서 재생할 장면 */
  slug: string
  /** 고른 영역의 작업인가(아니면 고리를 채우려 빌려 온 다른 영역 장 — 흐리게) */
  own: boolean
}

interface Card {
  file: string
  slug: string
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

  // ── 빛기둥 — 원판에서 고리로 퍼진다(더하기 섞기, 깊이 안 씀). 고리가 떠 있을 때만 ──────────
  const beamH = LIFT - CARD_H / 2 - 1.2
  const beamMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.96, 2.1, beamH, 48, 1, true), beamMat)
  beam.position.y = 1.2 + beamH / 2
  group.add(beam)

  const ring = new THREE.Group()
  ring.position.y = LIFT
  group.add(ring)

  // ── 커진 장 — 평면을 SEG 칸으로 나눠 두고 꼭짓점을 매 장면 곡면(고리 앞 자리) ⇄ 평면(위) 사이로 옮긴다 ──────────
  const popGeo = new THREE.PlaneGeometry(1, 1, SEG, 1)
  const popUV = Float32Array.from(popGeo.attributes.position.array)
  const popMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
  const pop = new THREE.Mesh(popGeo, popMat)
  pop.renderOrder = 5
  // 같은 꼴에 더하는 청록 — 오르는 도중에 가장 밝다(빛으로 빚어지는 느낌), 다 서면 옅은 막만 남는다
  const glowMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
  const glow = new THREE.Mesh(popGeo, glowMat)
  glow.renderOrder = 6
  // 테두리 — 위 줄 → 아래 줄(거꾸로) 한 바퀴
  const rimGeo = new THREE.BufferGeometry()
  rimGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 2 * 3), 3))
  const rimMat = new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
  const popRim = new THREE.LineLoop(rimGeo, rimMat)
  popRim.renderOrder = 7
  // 빛 다리 — 렌즈에서 커진 장의 아랫변으로 퍼진다(아래가 밝고 위로 옅어지는 더하기 섞기)
  const bridgeGeo = new THREE.BufferGeometry()
  bridgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3))
  bridgeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array([0.13, 0.26, 0.3, 0.13, 0.26, 0.3, 0.02, 0.05, 0.06, 0.02, 0.05, 0.06]), 3))
  bridgeGeo.setIndex([0, 1, 2, 1, 3, 2])
  const bridgeMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
  const bridge = new THREE.Mesh(bridgeGeo, bridgeMat)
  bridge.renderOrder = 4
  const popParts = [pop, glow, popRim, bridge]
  for (const o of popParts) {
    o.visible = false
    o.frustumCulled = false
    group.add(o)
  }

  // ── 재생 화면 — 커진 장 자리의 실제 장면 페이지(CSS3D 층, 캔버스 뒤). 구멍으로 비친다 ──────────
  const liveWrap = document.createElement('div')
  Object.assign(liveWrap.style, { position: 'relative', width: `${LIVE_W}px`, height: `${LIVE_H}px`, overflow: 'hidden', background: '#05090b', pointerEvents: 'none' })
  const liveFrame = document.createElement('iframe')
  // TV 안 페이지로 연다 — 장면 페이지가 사이트 바 · 제목 줄을 숨기고 장면만 꽉 채운다
  liveFrame.name = TV_FRAME_NAME
  liveFrame.title = 'hologram'
  liveFrame.tabIndex = -1
  Object.assign(liveFrame.style, { width: '100%', height: '100%', border: '0', display: 'block', background: 'transparent' })
  liveWrap.appendChild(liveFrame)
  // 홀로그램 막 — 아주 옅은 주사선 · 청록으로 물든 가장자리
  const liveFilm = document.createElement('div')
  Object.assign(liveFilm.style, {
    position: 'absolute',
    inset: '0',
    pointerEvents: 'none',
    background: 'repeating-linear-gradient(0deg, rgba(127,230,255,0.06) 0 1px, transparent 1px 4px)',
    boxShadow: 'inset 0 0 70px rgba(127,230,255,0.22)',
    mixBlendMode: 'screen',
  })
  liveWrap.appendChild(liveFilm)
  const liveObj = new CSS3DObject(liveWrap)
  liveObj.scale.setScalar(POP_W / LIVE_W)
  liveObj.position.set(0, POP_Y, POP_Z)
  liveObj.visible = false
  group.add(liveObj)
  const liveHole = holeMesh(POP_W, POP_H)
  liveHole.position.set(0, POP_Y, POP_Z)
  group.add(liveHole)

  let cards: Card[] = []
  let locale: StillLocale = 'ko'
  let focus: number | null = null
  let angle = 0
  /** 고리가 떠오른 정도(0 꺼짐 ⇄ 1 다 떠오름) — 장면 묶음이 바뀌면 0 에서 다시 */
  let shown = 0
  let target = 0
  /** 고리가 보이는 정도 — 장을 고르면 사라지고, 풀면 돌아온다 */
  let ringK = 1
  /** 커진(오르는 · 내려앉는) 장 · 커진 정도(0 고리 앞 ⇄ 1 다 펴짐)와 그 빠르기 */
  let popIdx: number | null = null
  let p = 0
  let pv = 0
  let pTarget = 0
  /** 재생 — 띄운 장 · 첫 그림이 앉았나 · 스틸 ⇄ 재생(0..1) */
  let liveFor: number | null = null
  let liveReady = false
  let live = 0

  liveFrame.addEventListener('load', () => {
    if (liveFor == null || !liveFrame.getAttribute('src') || liveFrame.src === 'about:blank') return
    const src = liveFrame.src
    window.setTimeout(() => {
      if (liveFrame.src === src && liveFor != null) liveReady = true
    }, LIVE_SETTLE_MS)
  })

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

  function stopLive() {
    liveFor = null
    liveReady = false
    live = 0
    liveFrame.removeAttribute('src')
    liveFrame.src = 'about:blank'
    liveObj.visible = false
    liveHole.visible = false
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
    popIdx = null
    p = pv = pTarget = 0
    popMat.map = null
    stopLive()
  }

  /** 클립보드에서 고른 장면들 — 같은 묶음이면 고른 장만 바꾼다 */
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
      return { file: it.file, slug: it.slug, own: it.own, theta: i * gap, mesh: m, edge }
    })
    for (const c of cards) loadStill(c)
    angle = 0
    shown = 0
    target = cards.length ? 1 : 0
    // 처음부터 장을 고른 채로 왔으면 고리 없이 바로 그 장이 오른다
    ringK = focus == null ? 1 : 0
  }

  function setLocale(next: StillLocale) {
    if (next === locale) return
    locale = next
    for (const c of cards) loadStill(c)
  }

  // ── 그리기 — 앞(+z, 보는 쪽)을 향한 장일수록 밝고, 뒤편 장은 빛 틀만. 떠오를 땐 아래에서 올라오고, 사라질 땐 가라앉는다 ──────────
  function paint() {
    const k = shown * ringK
    ring.rotation.y = angle
    ring.position.y = LIFT - (1 - shown) * 2 - (1 - ringK) * 3
    ring.scale.setScalar(0.9 + 0.1 * ringK)
    beamMat.opacity = 0.11 * k
    const src = popIdx != null ? cards[popIdx] : null
    for (const c of cards) {
      const front = Math.max(0, Math.cos(c.theta + angle))
      const dim = c.own ? 1 : 0.5
      // 커지는 장은 고리에서 빠져나간다 — 그 자리는 비운다
      const out = c === src ? 1 - smooth(p * 3) : 1
      c.mesh.material.opacity = (0.1 + 0.88 * front) * dim * k * out
      c.edge.material.opacity = (0.3 + 0.65 * front) * dim * k * out
      c.mesh.visible = c.edge.material.opacity > 0.002
    }
    paintPop(src)
  }

  /**
   * 커진 장 — 위로 오르기가 앞서고, 곡면이 펴지며 커지기가 조금 늦게 따라온다(한 덩어리로 툭 커지지 않게).
   * 곡면 자리는 고리 앞(+z) — 뜨기 전에 고리가 그 장 앞에 다 서 있다.
   */
  function paintPop(src: Card | null) {
    const on = src != null && p > 0.002
    for (const o of popParts) o.visible = on
    liveHole.visible = on && live > 0.001
    if (!src || !on) return
    const rise = smooth(p * 1.15)
    const open = smooth((p - 0.12) / 0.88)
    const arc = ((Math.PI * 2) / cards.length) * FILL
    const w0 = 2 * R * Math.sin(arc / 2)
    const cy = LIFT + (POP_Y - LIFT) * rise
    const h = CARD_H + (POP_H - CARD_H) * open
    const w1 = w0 + (POP_W - w0) * open
    const pos = popGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const u = popUV[i * 3]
      const v = popUV[i * 3 + 1]
      // 곡면 → 평면: 가로 자리는 호 위 → 곧은 폭으로, 깊이는 원통 → 한 면으로
      const phi = u * arc
      const xc = R * Math.sin(phi)
      const zc = R * Math.cos(phi)
      pos.setXYZ(i, xc + (u * w1 - xc) * open, cy + v * h, zc + (POP_Z - zc) * open)
    }
    pos.needsUpdate = true
    const rimPos = rimGeo.attributes.position as THREE.BufferAttribute
    for (let k = 0; k <= SEG; k++) {
      rimPos.setXYZ(k, pos.getX(k), pos.getY(k), pos.getZ(k))
      const j = SEG + 1 + (SEG - k)
      rimPos.setXYZ(SEG + 1 + k, pos.getX(j), pos.getY(j), pos.getZ(j))
    }
    rimPos.needsUpdate = true
    // 빛 다리 — 렌즈 → 커진 장의 아랫변 양 끝
    const br = bridgeGeo.attributes.position as THREE.BufferAttribute
    br.setXYZ(0, -1.6, 1.25, 0)
    br.setXYZ(1, 1.6, 1.25, 0)
    const bl = SEG + 1
    br.setXYZ(2, pos.getX(bl), pos.getY(bl), pos.getZ(bl))
    br.setXYZ(3, pos.getX(bl + SEG), pos.getY(bl + SEG), pos.getZ(bl + SEG))
    br.needsUpdate = true

    const map = src.mesh.material.map
    if (popMat.map !== map) {
      popMat.map = map
      popMat.color.set(map ? '#ffffff' : TEAL)
      popMat.needsUpdate = true
    }
    const vis = smooth(p * 1.4) * shown
    // 재생이 스며들면 스틸은 걷히고 옅은 청록 막만 남는다
    popMat.opacity = 0.95 * vis * (1 - live)
    glowMat.opacity = (0.04 + 0.32 * Math.sin(Math.PI * Math.min(1, p))) * vis
    rimMat.opacity = 0.9 * vis
    bridgeMat.opacity = vis * (0.5 + 0.5 * open)
  }
  paint()

  /** 임계 감쇠 용수철 — 멈춘 데서 부드럽게 출발해 넘치지 않고 선다. 오를 땐 느긋하게, 내려앉을 땐 조금 빠르게 */
  function stepPop(dt: number, reduced: boolean) {
    if (reduced) {
      p = pTarget
      pv = 0
      return
    }
    const w = pTarget > p ? 6.5 : 9
    const n = Math.max(1, Math.ceil(dt * 120))
    const h = dt / n
    for (let i = 0; i < n; i++) {
      pv += (w * w * (pTarget - p) - 2 * w * pv) * h
      p += pv * h
    }
    if (Math.abs(p - pTarget) < 5e-4 && Math.abs(pv) < 5e-3) {
      p = pTarget
      pv = 0
    }
  }

  /**
   * dt 만큼 민다 — 움직였으면 true(엔진이 다시 그린다). playing = 클립보드 앞에 서 있다(그때만 장면을 재생한다).
   * 차례: 고른 장이 바뀌면 재생 → 스틸로 걷고, 장이 내려앉고, 고리(보이지 않으면 바로)가 다음 장 앞에 서고, 그 장이 오르고, 다 서면 재생.
   */
  function step(dt: number, reduced: boolean, playing: boolean): boolean {
    const a0 = angle
    const s0 = shown
    const p0 = p
    const k0 = ringK
    const l0 = live
    shown = reduced ? target : target + (shown - target) * Math.exp(-RISE * dt)
    if (Math.abs(shown - target) < 0.002) shown = target

    const keep = popIdx != null && popIdx === focus
    // 재생 — 고른 장이 다 커져 서 있고 클립보드 앞일 때만
    const wantLive = keep && playing && p > 0.995 && pTarget === 1
    if (wantLive && liveFor !== popIdx && popIdx != null) {
      liveFor = popIdx
      liveReady = false
      liveObj.visible = true
      liveFrame.src = `/s/${cards[popIdx].slug}`
    }
    const liveGoal = wantLive && liveReady ? 1 : 0
    live = reduced ? liveGoal : liveGoal + (live - liveGoal) * Math.exp(-(liveGoal > live ? LIVE_IN : LIVE_OUT) * dt)
    if (Math.abs(live - liveGoal) < 0.002) live = liveGoal
    if (!wantLive && live === 0 && liveFor != null) stopLive()

    // 커진 장이 고른 장과 다르면 — 재생을 먼저 걷고 내려앉힌다. 다 앉으면 고른 장으로 바꾼다
    if (!keep && popIdx != null) {
      pTarget = live > 0 ? p : 0
      if (p < 0.004 && live === 0) {
        popIdx = null
        p = pv = 0
      }
    }
    if (popIdx == null && focus != null) popIdx = focus
    // 고리는 장을 고르면 사라지고, 커진 장이 거의 내려앉은 뒤에야 돌아온다
    const ringGoal = focus == null && (popIdx == null || p < 0.35) ? 1 : 0
    ringK = reduced ? ringGoal : ringGoal + (ringK - ringGoal) * Math.exp(-RING_FADE * dt)
    if (Math.abs(ringK - ringGoal) < 0.002) ringK = ringGoal

    if (cards.length) {
      if (popIdx != null) {
        const th = cards[popIdx].theta
        const goal = -th + Math.PI * 2 * Math.round((angle + th) / (Math.PI * 2))
        // 고리가 안 보이면 바로 선다 — 기다릴 까닭이 없다
        angle = reduced || ringK < 0.02 ? goal : goal + (angle - goal) * Math.exp(-SEEK * dt)
        if (popIdx === focus && Math.abs(angle - goal) < SETTLED) pTarget = 1
      } else if (!reduced) angle -= SPIN * dt * ringK
    }
    stepPop(dt, reduced)
    const moved = Math.abs(angle - a0) > 1e-5 || Math.abs(shown - s0) > 1e-4 || Math.abs(p - p0) > 1e-5 || Math.abs(ringK - k0) > 1e-4 || Math.abs(live - l0) > 1e-4
    if (!moved) return false
    paint()
    return true
  }

  onDesk(group, at.x, at.z, 0)
  group.traverse((o) => (o.castShadow = false))
  base.castShadow = true

  return { group, pickables: [base], step, setItems, setLocale }
}
