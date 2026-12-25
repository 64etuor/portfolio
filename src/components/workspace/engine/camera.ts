// 카메라 — 둘러보기 · 물건 앞 자세, 그 사이의 비행, 포인터 시차 · 끌어 돌리기, 화면 크기.
import * as THREE from 'three'
import type { ZoneId } from '../room'
import { clamp01, damp, easeInOut } from '../anim'
import { BACK_DELAY_MS, FLY_S, FOV, NOTE_SPLIT, ORBIT_RATE, ORBIT_RATE_REDUCED, PARALLAX_RATE, VIEW_DIR } from './constants'
import type { Ctx, Pose } from './ctx'
import { OPENING_DOF, OPENING_SHOTS, openingBucket, openingZoom, type OpeningShot } from '@/lib/desk/opening'

/** 시차 · 끌어 돌린 각이 이만큼 안으로 다가오면 바로 닿은 것으로(시차 1e-3 ≈ 0.006cm · 각 2e-4rad ≈ 방 건너편 0.04cm) */
const SETTLE = 1e-3
const SETTLE_ORBIT = 2e-4
import type { Frames } from './frames'

export type Cam = ReturnType<typeof createCamera>

/** `hasDrag` = 포인터로 방을 끌고 있다(누른 채) — 그동안은 다가가 있어도 돌린 각을 놓지 않는다 */
export function createCamera(ctx: Ctx, frames: Frames, hasDrag: () => boolean) {
  const { opts, room, camera, renderer, deck } = ctx

  // ── 카메라 자세 ────────────────────────────────────────────
  const tmpV = new THREE.Vector3()
  const tmpM = new THREE.Matrix4()

  function lookPose(eye: THREE.Vector3, target: THREE.Vector3, up: THREE.Vector3): Pose {
    tmpM.lookAt(eye, target, up)
    return { pos: eye.clone(), quat: new THREE.Quaternion().setFromRotationMatrix(tmpM) }
  }

  /** 둘러보기: 방 상자를 화면의 비운 자리(오른쪽 칸) 안에 맞춘다. */
  function overviewPose(): Pose {
    const { vw, vh } = ctx
    const ins = opts.insets()
    const box = room.overview.clone()
    if (ctx.narrow) {
      box.min.x = -78
      box.max.x = 52
      box.min.y = 70
    }
    const center = box.getCenter(new THREE.Vector3())
    const rect = { x0: ins.overviewLeft, x1: vw - ins.right, y0: ins.overviewTop, y1: vh - ins.overviewBottom }
    const corners: THREE.Vector3[] = []
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z))
    const target = center.clone()
    let dist = 400
    let pose = lookPose(target.clone().addScaledVector(VIEW_DIR, dist), target, new THREE.Vector3(0, 1, 0))
    const cam = camera.clone()
    for (let i = 0; i < 8; i++) {
      cam.position.copy(pose.pos)
      cam.quaternion.copy(pose.quat)
      cam.updateMatrixWorld()
      let x0 = Infinity
      let x1 = -Infinity
      let y0 = Infinity
      let y1 = -Infinity
      for (const c of corners) {
        tmpV.copy(c).project(cam)
        const px = (tmpV.x * 0.5 + 0.5) * vw
        const py = (-tmpV.y * 0.5 + 0.5) * vh
        x0 = Math.min(x0, px)
        x1 = Math.max(x1, px)
        y0 = Math.min(y0, py)
        y1 = Math.max(y1, py)
      }
      const k = Math.max((x1 - x0) / (rect.x1 - rect.x0), (y1 - y0) / (rect.y1 - rect.y0))
      dist *= k
      // 상자 가운데를 비운 자리 가운데로: 화면 오른쪽 · 아래로 옮기려면 카메라를 왼쪽 · 위로
      const wpp = (2 * dist * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / vh
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(pose.quat)
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(pose.quat)
      const dx = (rect.x0 + rect.x1) / 2 - (x0 + x1) / 2
      const dy = (rect.y0 + rect.y1) / 2 - (y0 + y1) / 2
      target.addScaledVector(right, -dx * wpp).addScaledVector(up, dy * wpp)
      pose = lookPose(target.clone().addScaledVector(VIEW_DIR, dist), target, new THREE.Vector3(0, 1, 0))
    }
    return pose
  }

  /** 영역: 면을 정면으로, 위 막대 · 여백을 뺀 자리에 꼭 맞게. */
  /**
   * 영역 앞 자세. `cover` = 크게 보기로 파고드는 끝 — 정면에서 면이 화면을 꽉 덮는 거리(위 막대 · 여백 무시).
   * 면에 `view`(비낀 각)가 있으면 그만큼 옆 · 위에서 본다 — 정면으로 붙으면 겹겹의 판이 납작해 보이므로.
   */
  function zonePose(zone: ZoneId, scale = 1, cover = false): Pose {
    const { vw, vh } = ctx
    // 이력서는 프린터에서 나오는 중일 수 있다 — 다가갈 자리는 종이가 앉을 자리
    if (zone === 'paper' && room.printer.k < 1) return room.printer.rest(() => zonePose(zone, scale, cover))
    const s = room.surfaces[zone]
    s.anchor.updateWorldMatrix(true, false)
    const center = new THREE.Vector3().setFromMatrixPosition(s.anchor.matrixWorld)
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(s.anchor.matrixWorld))
    const t0 = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    if (cover) {
      const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q)
      const u = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
      const d = Math.min(s.h / 2 / t0, s.w / 2 / (t0 * (vw / vh))) * 0.97
      const eye = center.clone().addScaledVector(n, d)
      return lookPose(eye, center, u)
    }
    if (s.view) {
      // 비낀 각: 면의 위축(세상 위)으로 돌고, 면의 오른축으로 내려다본다
      const r0 = new THREE.Vector3(1, 0, 0).applyQuaternion(q)
      q.premultiply(new THREE.Quaternion().setFromAxisAngle(r0, -s.view.pitch)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.view.yaw))
    }
    // 꽉 채우는 면(종이): 위 막대 아래부터 화면 끝까지 — 옆 · 아래 여백은 두지 않는다
    const ins0 = opts.insets()
    const ins = s.fill ? { ...ins0, left: 0, right: 0, bottom: 10 } : ins0
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(q)
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
    const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    const availW = vw - ins.left - ins.right
    const availH = vh - ins.top - ins.bottom
    // 화면 아래까지 함께 담을 물건(컴퓨터 턱의 다이얼) — 담는 높이를 늘리고 가운데를 그만큼 내린다
    const below = s.frameBelow ?? 0
    center.addScaledVector(up, -below / 2)
    // 옆에 함께 담을 물건(이력서 옆 전체 이력서 더미) — 담는 폭을 늘리고 가운데를 그만큼 그쪽으로(− = 왼쪽)
    // 세로 화면에선 옆 물건까지 담으면 면이 손톱만 해진다(클립보드 옆 홀로그램) — 면만 담는다
    const side = vw < vh ? 0 : (s.frameRight ?? 0)
    center.addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(q), side / 2)
    const dH = (s.h + below) / 2 / t / (availH / vh)
    const dW = (s.w + Math.abs(side)) / 2 / (t * (vw / vh)) / (availW / vw)
    const d = Math.max(dH, dW) * scale * (s.view ? 1.2 : 1)
    const wpp = (2 * d * t) / vh
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q)
    // 비운 자리의 가운데에 오도록 카메라를 비낀다(위 막대가 있으면 화면이 조금 아래로)
    const shiftY = ((ins.top - ins.bottom) / 2) * wpp
    const shiftX = ((ins.left - ins.right) / 2) * wpp
    const eye = center.clone().addScaledVector(normal, d).addScaledVector(up, shiftY).addScaledVector(right, -shiftX)
    const target = eye.clone().addScaledVector(normal, -d)
    return lookPose(eye, target, up)
  }

  /**
   * 페이지 자세 — 면을 정면으로, 넘어갈 페이지(전체 화면)가 그 물건을 그릴 바로 그 자리 · 크기에 맞춘다.
   * 도착해 페이지로 바뀌어도 종이가 한 px 도 움직이지 않는다(위 · 옆이 화면 밖으로 넘쳐도 된다).
   */
  function pagePose(zone: ZoneId): Pose {
    const { vw, vh } = ctx
    if (zone === 'paper' && room.printer.k < 1) return room.printer.rest(() => pagePose(zone))
    const r = opts.pageRect?.()
    if (!r) return zonePose(zone, 1, true)
    const s = room.surfaces[zone]
    s.anchor.updateWorldMatrix(true, false)
    const center = new THREE.Vector3().setFromMatrixPosition(s.anchor.matrixWorld)
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(s.anchor.matrixWorld))
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q)
    const u = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q)
    const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    // 종이 폭(세계) ↔ 화면 폭 r.w(px)
    const d = (s.w / r.w) * (vh / (2 * t))
    const wpp = (2 * d * t) / vh
    const hpx = (r.w * s.h) / s.w
    const dx = r.x + r.w / 2 - vw / 2
    const dy = r.y + hpx / 2 - vh / 2
    const eye = center
      .clone()
      .addScaledVector(n, d)
      .addScaledVector(right, -dx * wpp)
      .addScaledVector(u, dy * wpp)
    return lookPose(eye, eye.clone().addScaledVector(n, -d), u)
  }

  /** 첫 화면(커피 오프닝)의 클로즈업 — 화면 비율 칸마다 정해 둔 구도(찍는 스크립트가 같은 자세에서 사진 · 영상을 뜬다).
   *  shotOverride = 찍는 스크립트가 구도를 고를 때만 */
  let shotOverride: OpeningShot | null = null
  function openingPose(): Pose {
    const s = shotOverride ?? OPENING_SHOTS[openingBucket(ctx.vw, ctx.vh)]
    const look = room.mug.rim.clone().add(new THREE.Vector3(...s.look))
    const dir = new THREE.Vector3(Math.sin(s.az) * Math.cos(s.el), Math.sin(s.el), Math.cos(s.az) * Math.cos(s.el))
    return lookPose(look.clone().addScaledVector(dir, s.dist), look, new THREE.Vector3(0, 1, 0))
  }
  /** 카메라에서 본 깊이(시선 방향 거리, cm) */
  const fwd = new THREE.Vector3()
  const depthOf = (p: THREE.Vector3, pos: THREE.Vector3, quat: THREE.Quaternion) =>
    tmpV
      .copy(p)
      .sub(pos)
      .dot(fwd.set(0, 0, -1).applyQuaternion(quat))
  /** 심도 — radius 0 이면 끔(평소대로 그린다). 엔진의 프레임이 읽는다 */
  const dof = { radius: 0, focus: 100 }
  /** 클로즈업에 서 있는 동안의 확대(cover) · 물러나는 동안 1 로 */
  let zoom = 1
  function setZoom(z: number) {
    if (Math.abs(camera.zoom - z) < 1e-6) return
    camera.zoom = z
    camera.updateProjectionMatrix()
  }
  /** 첫 비행을 시작하라는 신호(받는 쪽이 첫 화면을 걷은 뒤) */
  let play!: () => void
  const playing = new Promise<void>((r) => (play = r))

  // ── 카메라 비행 ────────────────────────────────────────────
  const cur: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }
  /** aim = 보던 물건을 계속 바라보며 물러난다 — 처음엔 그 물건(a)을, 갈수록 도착 자세가 보는 곳을 본다(두 자세를 그냥 섞으면 중간에 바닥을 본다) */
  let fly: {
    from: Pose
    to: () => Pose
    t: number
    dur: number
    arc: number
    done?: () => void
    framed?: Pose
    aim?: { a: THREE.Vector3; up: THREE.Vector3 }
    /** 첫 화면에서 물러남 — 확대 · 심도가 함께 풀린다. carried = 그 비행이 다른 비행에 끊겼다(확대 · 흐림을 이 비행 앞쪽에서 마저 푼다) */
    intro?: { zoom: number; radius: number; carried?: boolean }
  } | null = null
  /** 돌아와 물러나기 전까지 서 있을 자리 — 그사이 창 크기가 바뀌어도(스크롤바가 사라지는 등) 둘러보기로 건너뛰지 않는다 */
  let hold: (() => Pose) | null = null
  const parallax = new THREE.Vector2()
  const parallaxGoal = new THREE.Vector2()
  // 둘러볼 때 배경을 끌면 방을 조금 돌려 본다(가로 · 세로 각, 라디안) — 물건 앞으로 다가가면 제자리로
  const orbit = new THREE.Vector2()
  const orbitGoal = new THREE.Vector2()
  const neutralOrbit = new THREE.Vector2()
  const orbitPivot = room.overview.getCenter(new THREE.Vector3())
  const orbitQ = new THREE.Quaternion()
  const orbitQ2 = new THREE.Quaternion()
  const Y_AXIS = new THREE.Vector3(0, 1, 0)
  const aimFwd = new THREE.Vector3()
  const aimB = new THREE.Vector3()
  const aimT = new THREE.Vector3()
  const aimUp = new THREE.Vector3()
  const aimQ = new THREE.Quaternion()
  const smoothstep = (a: number, b: number, x: number) => {
    const t = clamp01((x - a) / (b - a))
    return t * t * (3 - 2 * t)
  }

  /** `exact` = 거리로 늘이지 않고 꼭 dur 초 — 다른 움직임(출력되는 종이)과 박자를 맞출 때 */
  function flyTo(to: () => Pose, dur: number, done?: () => void, exact = false) {
    const from = { pos: cur.pos.clone(), quat: cur.quat.clone() }
    const end = to()
    const dist = from.pos.distanceTo(end.pos)
    fly = { from, to, t: 0, dur: opts.reducedMotion ? 0.001 : exact ? dur : dur * (0.75 + Math.min(0.5, dist / 900)), arc: Math.min(40, dist * 0.12), done }
    // 첫 화면에서 물러나던 비행(또는 클로즈업)을 끊고 다른 곳으로 — 남은 확대 · 흐림을 이 비행에서 마저 푼다(그대로 굳지 않게)
    if (Math.abs(zoom - 1) > 1e-6 || dof.radius > 0) fly.intro = { zoom, radius: dof.radius, carried: true }
  }

  // 액자 인쇄면과 판독용 HTML을 같은 크기와 중심에 맞춘다 — 인쇄면 정면(기댄 각 그대로)에서, 테 바깥 폭이 판독면 폭이 되는 거리.
  const poemView = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }
  const poemN = new THREE.Vector3()
  const poemU = new THREE.Vector3()
  function poemPose(): Pose {
    // Workspace.module.css .poemReader --print · .poemFrame margin 과 같은 식 — 하나를 바꾸면 다른 하나도
    const width = Math.min(ctx.vw * 0.94, (ctx.vh - 184) * 0.75)
    const height = (width * 51) / 39
    const lift = ctx.vh / 2 - (Math.max(76, (ctx.vh - height - 70) / 2) + height / 2)
    const unit = room.poem.frameW / Math.max(1, width)
    const hit = room.poem.hit
    hit.updateWorldMatrix(true, false)
    hit.matrixWorld.decompose(poemView.pos, poemView.quat, tmpV)
    poemN.set(0, 0, 1).applyQuaternion(poemView.quat)
    poemU.set(0, 1, 0).applyQuaternion(poemView.quat)
    // 판독면은 화면 가운데보다 lift 만큼 위(아래 도구 막대 자리) — 카메라는 그만큼 인쇄면 아래쪽으로
    poemView.pos.addScaledVector(poemU, -lift * unit).addScaledVector(poemN, (ctx.vh * unit) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))))
    return poemView
  }

  // 스크래치 노트를 내려다보는 자리 — 장이 화면 왼쪽 칸(좁은 화면은 위 칸)에 꼭 맞고 똑바로 선다. 남은 칸은 생각 풍선(SitesPanel) — 그 꼬리 동그라미가 지나갈 틈을 둔다
  const noteView = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }
  function notePose(): Pose {
    const { vw, vh } = ctx
    const rect = vw < NOTE_SPLIT ? { x0: 16, x1: vw - 16, y0: 60, y1: vh * 0.42 } : { x0: vw * 0.03, x1: vw * 0.34, y0: 56, y1: vh - 48 }
    const note = room.note
    const target = note.corners.reduce((a, c) => a.add(c), new THREE.Vector3()).multiplyScalar(1 / note.corners.length)
    // 앞에서 60° 내려다본다 — 노트가 돈 만큼 같이 돌아 장이 기울어 보이지 않게
    const el = 1.05
    const dir = new THREE.Vector3(Math.sin(note.yaw) * Math.cos(el), Math.sin(el), Math.cos(note.yaw) * Math.cos(el))
    const upY = new THREE.Vector3(0, 1, 0)
    let dist = 60
    let pose = lookPose(target.clone().addScaledVector(dir, dist), target, upY)
    const cam = camera.clone()
    cam.zoom = 1
    cam.updateProjectionMatrix()
    for (let i = 0; i < 8; i++) {
      cam.position.copy(pose.pos)
      cam.quaternion.copy(pose.quat)
      cam.updateMatrixWorld()
      let x0 = Infinity
      let x1 = -Infinity
      let y0 = Infinity
      let y1 = -Infinity
      for (const c of note.corners) {
        tmpV.copy(c).project(cam)
        const px = (tmpV.x * 0.5 + 0.5) * vw
        const py = (-tmpV.y * 0.5 + 0.5) * vh
        x0 = Math.min(x0, px)
        x1 = Math.max(x1, px)
        y0 = Math.min(y0, py)
        y1 = Math.max(y1, py)
      }
      dist *= Math.max((x1 - x0) / (rect.x1 - rect.x0), (y1 - y0) / (rect.y1 - rect.y0))
      const wpp = (2 * dist * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / vh
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(pose.quat)
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(pose.quat)
      target.addScaledVector(right, -((rect.x0 + rect.x1) / 2 - (x0 + x1) / 2) * wpp).addScaledVector(up, ((rect.y0 + rect.y1) / 2 - (y0 + y1) / 2) * wpp)
      pose = lookPose(target.clone().addScaledVector(dir, dist), target, upY)
    }
    noteView.pos.copy(pose.pos)
    noteView.quat.copy(pose.quat)
    return noteView
  }

  function resize() {
    const r = ctx.cssHost.getBoundingClientRect()
    const w = Math.max(1, r.width)
    const h = Math.max(1, r.height)
    // 크기가 그대로면 캔버스를 건드리지 않는다 — canvas.width 는 같은 값을 넣어도 그리기 버퍼를 새로 잡는다(GPU 가 수백 ms 멈춘다).
    // 멈춰 둔 엔진을 다시 붙일 때 · 크기 재기를 다시 걸 때(첫 알림) 그대로인 경우다
    if (w !== ctx.vw || h !== ctx.vh) {
      ctx.vw = w
      ctx.vh = h
      renderer.setSize(w, h, false)
      frames.setSize(w, h)
    }
    camera.aspect = ctx.vw / ctx.vh
    camera.updateProjectionMatrix()
    const nextNarrow = ctx.vw < 760
    if (nextNarrow !== ctx.narrow) {
      ctx.narrow = nextNarrow
      frames.rebuild()
    }
    if (fly?.framed) fly.framed = fly.to()
    if (!fly) {
      const p = hold ? hold() : ctx.zone ? zonePose(ctx.zone) : overviewPose()
      cur.pos.copy(p.pos)
      cur.quat.copy(p.quat)
      if (hold === openingPose) {
        zoom = openingZoom(ctx.vw, ctx.vh)
        dof.focus = depthOf(room.mug.rim, p.pos, p.quat)
      }
    }
    resizeDeck()
    ctx.dirty = true
  }
  function resizeDeck() {
    const r = opts.deckRects()
    deck.layout(r.nav, r.util, r.narrow)
    ctx.dirty = true
  }

  // ── 시작 자세 ──────────────────────────────────────────────
  /** `powerOn` = 화면을 바로 켠다(움직임 줄이기면 물러나는 비행이 없다). `ready` = 방이 보이기 시작한다(다 섰다 · 받는 쪽의 안전 시한) —
   *  첫 비행 · 돌아온 길의 비행은 그 뒤에. 따로 시한을 두지 않는다(보이지 않는 캔버스에서 먼저 날아가 버리지 않게) */
  function start(powerOn: () => void, ready: Promise<unknown>) {
    // 멈춰 둔 엔진을 다시 붙일 때 — 떠나던 비행 · 붙잡던 자세 · 첫 방문 클로즈업의 확대 · 흐림은 버린다(첫 화면 길이면 아래에서 다시 건다)
    fly = null
    hold = null
    zoom = 1
    setZoom(1)
    dof.radius = 0
    const end = overviewPose()
    // 움직임 줄이기 · 다시 들어옴(intro none, 돌아온 물건 없음) — 방 전체 자리에 바로 선다
    if (opts.reducedMotion || (!opts.start && opts.intro === 'none')) {
      cur.pos.copy(end.pos)
      cur.quat.copy(end.quat)
      powerOn()
    } else if (opts.start) {
      // 방금 보던 물건 바로 앞(크게 열기로 파고든 자리)에서 뒤로 물러난다. 필름이면 화면이 꺼졌다 다시 켜진다.
      // 종이(이력서)는 페이지에 있던 그 자리 · 크기에서 — 더 다가간 자리면 흰 종이가 화면을 덮었다가 물러나 보인다
      const { zone: from, film } = opts.start
      hold = () => (from === 'paper' ? pagePose(from) : zonePose(from, film ? 0.62 : 0.45))
      const start = hold()
      cur.pos.copy(start.pos)
      cur.quat.copy(start.quat)
      deck.setShown(false, true)
      // 페이지 화면을 얹어 둔 채 돌아왔다 — 방이 다 서서 그 화면이 걷히기 시작할 즈음 물러난다
      const back = () => {
        hold = null
        flyTo(overviewPose, film ? FLY_S.backFilm : FLY_S.back)
        if (fly) {
          // 물건에서 눈을 떼지 않은 채 높이 물러났다가, 마지막에 방 전체로 고개를 든다
          const s = room.surfaces[from]
          s.anchor.updateWorldMatrix(true, false)
          fly.aim = { a: new THREE.Vector3().setFromMatrixPosition(s.anchor.matrixWorld), up: new THREE.Vector3(0, 1, 0).applyQuaternion(cur.quat) }
          fly.arc = Math.min(80, fly.from.pos.distanceTo(overviewPose().pos) * 0.22)
        }
        deck.setShown(true)
      }
      // 방이 다 선 뒤에 물러난다(필름 끝은 그때까지 검은 덮개가 덮고 있다)
      void ready.then(() => window.setTimeout(back, film ? BACK_DELAY_MS.film : BACK_DELAY_MS.page))
    } else {
      // 첫 방문 — 머그 클로즈업(첫 화면의 커피 오프닝과 같은 구도 · 같은 심도)에 서 있다가, 받는 쪽이 첫 화면을 걷으면(play)
      // 머그에서 눈을 떼지 않은 채 물러나며 초점이 방으로 옮겨 가고, 마지막에 방 전체로 고개를 든다. 판은 그때 들어온다
      hold = openingPose
      const start = openingPose()
      cur.pos.copy(start.pos)
      cur.quat.copy(start.quat)
      zoom = openingZoom(ctx.vw, ctx.vh)
      dof.radius = OPENING_DOF.radius
      dof.focus = depthOf(room.mug.rim, start.pos, start.quat)
      deck.setShown(false, true)
      void Promise.all([ready, playing]).then(() => {
        if (hold !== openingPose) return
        hold = null
        const from = { pos: cur.pos.clone(), quat: cur.quat.clone() }
        flyTo(overviewPose, FLY_S.opening, undefined, true)
        if (fly) {
          fly.aim = { a: room.mug.rim.clone(), up: new THREE.Vector3(0, 1, 0).applyQuaternion(from.quat) }
          fly.arc = Math.min(60, from.pos.distanceTo(overviewPose().pos) * 0.16)
          fly.intro = { zoom, radius: dof.radius }
        }
        deck.setShown(true)
      })
    }
  }

  const camPos = new THREE.Vector3()
  const right = new THREE.Vector3()
  const upV = new THREE.Vector3()

  return {
    lookPose,
    overviewPose,
    zonePose,
    viewPoem(arrived?: () => void) {
      hold = arrived ? poemPose : null
      flyTo(hold ?? overviewPose, arrived ? FLY_S.focus : FLY_S.overview, arrived)
      if (fly) {
        // 고정된 벽면과 둘러보기 구도는 화면 크기가 달라질 때만 다시 맞춘다.
        fly.framed = fly.to()
        fly.arc *= 0.22
      }
    },
    poemCover() {
      if (hold !== poemPose || fly) return null
      // 둥근 몸체의 꼭짓점을 그대로 비춘다 — 상자 둘레로 재면 둥근 모서리만큼 위로 넘쳐 액자가 시계 위로 덜 보인다
      const body = room.clock.body as THREE.Mesh
      body.updateWorldMatrix(true, false)
      const pos = body.geometry.getAttribute('position')
      let l = Infinity
      let t = Infinity
      let r = -Infinity
      let b = -Infinity
      for (let i = 0; i < pos.count; i++) {
        tmpV.fromBufferAttribute(pos, i).applyMatrix4(body.matrixWorld).project(camera)
        const x = ((tmpV.x + 1) / 2) * ctx.vw
        const y = ((1 - tmpV.y) / 2) * ctx.vh
        l = Math.min(l, x)
        r = Math.max(r, x)
        t = Math.min(t, y)
        b = Math.max(b, y)
      }
      return { l, t, r, b, radius: (r - l) * room.clock.round }
    },
    viewNote(arrived?: () => void) {
      hold = arrived ? notePose : null
      flyTo(hold ?? overviewPose, arrived ? FLY_S.focus : FLY_S.overview, arrived)
      if (fly) {
        // 책상 위 가까운 물건 — 크게 솟았다 내려오지 않게. 내려다보는 각으로 그냥 돌리면 가는 도중 바닥을 비추므로
        // 오갈 때 노트에서 눈을 떼지 않는다(첫 물러남 · 돌아옴과 같은 aim)
        fly.arc *= 0.35
        fly.aim = { a: room.note.aimAt.clone(), up: new THREE.Vector3(0, 1, 0).applyQuaternion(cur.quat) }
      }
    },
    pagePose,
    flyTo,
    resize,
    resizeDeck,
    start,
    /** 첫 비행을 시작한다(받는 쪽이 첫 화면을 걷었다) — 방이 서기 전이면 선 뒤에 */
    play: () => play(),
    /** 첫 화면의 클로즈업에 서 있다(아직 물러나기 전) */
    get atOpening() {
      return hold === openingPose
    },
    /** 클로즈업에 선 채 다른 곳으로 간다 — 시작 비행은 하지 않는다(이어지는 비행이 확대 · 흐림을 푼다) */
    leaveOpening() {
      if (hold === openingPose) hold = null
    },
    dof,
    /** 찍는 스크립트 — 클로즈업 구도를 바꿔 본다(null = 정해 둔 구도) */
    overrideShot(s: OpeningShot | null) {
      shotOverride = s
      if (hold === openingPose) resize()
    },
    parallaxGoal,
    orbitGoal,
    /** 날고 있나 */
    get flying() {
      return fly !== null
    },
    /** 비행 · 시차 · 끌어 돌린 각 → 카메라 자리 */
    step(dt: number) {
      let moving = false
      if (fly) {
        fly.t += dt
        const k = clamp01(fly.t / fly.dur)
        const to = fly.framed ?? fly.to()
        let e = easeInOut(k)
        if (fly.framed) {
          // 벽에 가까워질수록 같은 거리에서도 액자가 더 많이 커진다. 접근과 복귀에 같은 곡선을 역으로 쓴다.
          const u = smoothstep(0, 1, k)
          e = u / (u + (1 - u) * Math.sqrt(to.pos.z / fly.from.pos.z))
        }
        cur.pos.lerpVectors(fly.from.pos, to.pos, e)
        cur.pos.y += Math.sin(Math.PI * e) * fly.arc
        if (fly.aim) {
          const kt = smoothstep(0.2, 0.95, k)
          aimFwd.set(0, 0, -1).applyQuaternion(to.quat)
          aimB.copy(to.pos).addScaledVector(aimFwd, to.pos.distanceTo(orbitPivot))
          aimT.lerpVectors(fly.aim.a, aimB, kt)
          aimUp
            .set(0, 1, 0)
            .applyQuaternion(to.quat)
            .lerp(fly.aim.up, 1 - kt)
            .normalize()
          tmpM.lookAt(cur.pos, aimT, aimUp)
          aimQ.setFromRotationMatrix(tmpM)
          cur.quat.slerpQuaternions(fly.from.quat, aimQ, smoothstep(0, 0.15, k)).slerp(to.quat, smoothstep(0.85, 1, k))
        } else cur.quat.slerpQuaternions(fly.from.quat, to.quat, e)
        // 첫 비행(끊겼다 이어진 것도)은 물러나기 시작하며 확대(cover)가 풀린다
        if (fly.intro) zoom = THREE.MathUtils.lerp(fly.intro.zoom, 1, smoothstep(0, 0.45, k))
        if (fly.intro?.carried) {
          // 끊긴 첫 비행의 남은 흐림 — 초점은 머그에 둔 채 흐림이 앞쪽에서 빨리 닫힌다
          const open = 1 - smoothstep(0, 0.35, k)
          dof.radius = fly.intro.radius * open
          dof.focus = depthOf(room.mug.rim, cur.pos, cur.quat)
        } else if (fly.intro) {
          // 초점이 머그에서 방 가운데로 옮겨 가며 흐림이 닫힌다(rack focus)
          const open = 1 - smoothstep(0.02, 0.5, k)
          dof.radius = fly.intro.radius * open
          const mugD = depthOf(room.mug.rim, cur.pos, cur.quat)
          const roomD = depthOf(orbitPivot, cur.pos, cur.quat)
          dof.focus = THREE.MathUtils.lerp(mugD, roomD, smoothstep(0.04, 0.42, k))
        }
        moving = true
        if (k >= 1) {
          const done = fly.done
          if (fly.intro) {
            zoom = 1
            dof.radius = 0
          }
          fly = null
          done?.()
        }
      }

      // 둘러볼 때만: 포인터를 따라 아주 조금 시차
      // 클로즈업에 서 있는 동안엔 움직이지 않는다 — 미리 찍은 첫 화면 그림과 한 화소도 어긋나지 않게(물러나기 시작하면 천천히 따라온다)
      const still = ctx.zone || opts.reducedMotion || hold === openingPose || hold === poemPose || hold === notePose
      const pgx = still ? 0 : parallaxGoal.x
      const pgy = still ? 0 : parallaxGoal.y
      const px0 = parallax.x
      const py0 = parallax.y
      parallax.x = damp(parallax.x, pgx, PARALLAX_RATE, dt)
      parallax.y = damp(parallax.y, pgy, PARALLAX_RATE, dt)
      // 지수 접근의 긴 꼬리를 자른다 — 남은 거리가 화면에서 1px 도 안 되는데 방 전체를 몇 초씩 다시 그리지 않게
      if (Math.abs(parallax.x - pgx) < SETTLE) parallax.x = pgx
      if (Math.abs(parallax.y - pgy) < SETTLE) parallax.y = pgy
      if (Math.abs(parallax.x - px0) + Math.abs(parallax.y - py0) > 1e-5) moving = true
      right.set(1, 0, 0).applyQuaternion(cur.quat)
      upV.set(0, 1, 0).applyQuaternion(cur.quat)
      camPos
        .copy(cur.pos)
        .addScaledVector(right, parallax.x * 6)
        .addScaledVector(upV, parallax.y * 3)
      camera.quaternion.copy(cur.quat)
      // 끌어 돌린 각: 방 가운데를 축으로 카메라를 돌린다(가로는 세계 위축, 세로는 카메라 오른축)
      if (ctx.zone && !hasDrag()) orbitGoal.set(0, 0)
      const goal = hold === poemPose || hold === notePose ? neutralOrbit : orbitGoal
      const ox0 = orbit.x
      const oy0 = orbit.y
      orbit.x = damp(orbit.x, goal.x, opts.reducedMotion ? ORBIT_RATE_REDUCED : ORBIT_RATE, dt)
      orbit.y = damp(orbit.y, goal.y, opts.reducedMotion ? ORBIT_RATE_REDUCED : ORBIT_RATE, dt)
      if (Math.abs(orbit.x - goal.x) < SETTLE_ORBIT) orbit.x = goal.x
      if (Math.abs(orbit.y - goal.y) < SETTLE_ORBIT) orbit.y = goal.y
      if (Math.abs(orbit.x - ox0) + Math.abs(orbit.y - oy0) > 1e-5) moving = true
      if (Math.abs(orbit.x) + Math.abs(orbit.y) > 1e-5) {
        orbitQ.setFromAxisAngle(Y_AXIS, orbit.x)
        orbitQ2.setFromAxisAngle(right, orbit.y)
        orbitQ.multiply(orbitQ2)
        camPos.sub(orbitPivot).applyQuaternion(orbitQ).add(orbitPivot)
        camera.quaternion.premultiply(orbitQ)
      }
      camera.position.copy(camPos)
      camera.updateMatrixWorld()
      setZoom(zoom)
      return moving
    },
  }
}
