// 스크래치 노트 — 스킬 클립보드 앞 책상 위. 왼쪽 가장자리를 천 테이프로 풀칠해 묶은 아이디어 패드, 장마다 만든 웹사이트 하나의 낙서(doodles.ts).
// 누르면 카메라가 노트를 내려다보고 오른쪽에 그 사이트의 생각 풍선이 뜬다(Workspace · SitesPanel).
// 스프링이 아니라 옆 묶음인 까닭: 장을 넘기는 움직임을 책처럼 왼쪽 경첩(leaf)을 축으로 한 장의 휨으로 만들 수 있게 —
// 맨 위 장은 가로로 잘게 나눈 판이고 원점이 경첩(왼쪽 변)이라, 넘길 때는 꼭짓점을 경첩 둘레로 말아 올리기만 하면 된다.
import * as THREE from 'three'
import { canvas, HAND } from '@/lib/desk/canvas'
import { DESK_SITES } from '@/lib/desk/sites'
import { drawScrapPage, drawSitePage, NOTE_H, NOTE_W } from '../doodles'
import { crumple } from './crumple'
import { tex } from '../textures'
import { blob, mesh, PHOTO_TIMEOUT_MS, std, type Kit } from './kit'

/** 노트 자리 — 클립보드(x −118, 벽에 기댐) 바로 앞, 홀로그램 투영기(x −80) 왼쪽 */
const AT = { x: -112, z: 48, ry: 0.14 }
const BACK = 0.22
const PAGES = 0.6
const TOP = BACK + PAGES + 0.02
/** 묶는 천 테이프가 장 위를 덮는 폭(장 왼쪽 변부터) */
const SPINE = 0.75
/** 맨 위 장을 가로로 나눈 칸 수 — 넘길 때 휘는 매끄러움 */
const LEAF_SEGS = 40

export function buildNote(kit: Kit) {
  const { keep, blobTex, onDesk, pending, late } = kit
  const group = new THREE.Group()
  const pick: THREE.Object3D[] = []

  // 뒤 판지 · 종이 묶음 · 맨 위 장(낙서)
  const back = mesh(new THREE.BoxGeometry(NOTE_W + 0.5, BACK, NOTE_H + 0.4), std('#8b8174', 0.85))
  back.position.y = BACK / 2
  const stack = mesh(new THREE.BoxGeometry(NOTE_W, PAGES, NOTE_H - 0.1), std('#efe9dc', 0.9))
  stack.position.set(0, BACK + PAGES / 2, 0.05)
  const pageCanvas = canvas(2, 2)
  const draw = (fonts: boolean) => {
    drawSitePage(pageCanvas, DESK_SITES[0].id, fonts)
    pageTex.needsUpdate = true
  }
  const pageTex = keep(tex(pageCanvas))
  draw(false)
  // 맨 위 장 — 경첩(왼쪽 변)이 원점. 판은 눕혀(xz) 두고 가로로 잘게 나눈다
  const leafGeo = new THREE.PlaneGeometry(NOTE_W, NOTE_H, LEAF_SEGS, 1).rotateX(-Math.PI / 2).translate(NOTE_W / 2, 0, 0)
  const page = mesh(leafGeo, std('#ffffff', 0.9, 0, { map: pageTex }), false, true)
  const leaf = new THREE.Group()
  leaf.position.set(-NOTE_W / 2, TOP, 0)
  leaf.add(page)
  group.add(back, stack, leaf)
  pick.push(back, stack, page)

  // 묶음 — 왼쪽 변을 감싼 천 테이프(위 · 옆 · 아래를 한 번에 덮는 납작한 상자)
  const tape = std('#2e3746', 0.92)
  const spineH = TOP + 0.08
  const spine = mesh(new THREE.BoxGeometry(SPINE + 0.35, spineH, NOTE_H + 0.42), tape)
  spine.position.set(-NOTE_W / 2 + SPINE / 2 - 0.35 / 2 - 0.02, spineH / 2, 0)
  group.add(spine)
  pick.push(spine)

  // 구겨 버린 장들 — 노트 위쪽 둘레에(낙서는 가리지 않게). 이 노트에서 찢어 구긴 장(room/crumple.ts)
  const balls: THREE.Mesh[] = []
  const scrapCanvas = () => {
    const c = canvas(2, 2)
    drawScrapPage(c)
    return c
  }
  const crumpled = std('#ffffff', 0.82, 0, { map: keep(tex(scrapCanvas())), side: THREE.DoubleSide })
  const sheets: [number, number, number, number][] = [
    // x, z, 반지름, seed
    [-2.6, -14.2, 2.6, 11],
    [7.2, -11.2, 2.2, 29],
    [-11.6, -7.6, 2.4, 47],
  ]
  for (const [x, z, r, seed] of sheets) {
    // 가장 낮은 점이 책상(또는 장)에 닿게
    const geo = crumple(r, seed)
    geo.computeBoundingBox()
    const ball = mesh(geo, crumpled)
    const onPage = Math.abs(x) < NOTE_W / 2 && Math.abs(z) < NOTE_H / 2 + 0.6
    ball.position.set(x, (onPage ? TOP : 0) - geo.boundingBox!.min.y - 0.05, z)
    group.add(ball)
    balls.push(ball)
  }

  // 연필 — 장 오른쪽 옆 책상 위, 아래쪽에 나란히(낙서도, 위쪽에서 나가는 생각 풍선 꼬리도 가리지 않게)
  const pencil = new THREE.Group()
  const L = 13
  const R = 0.36
  const body = mesh(new THREE.CylinderGeometry(R, R, L, 6), std('#e2ab35', 0.45, 0, { clearcoat: 0.6, clearcoatRoughness: 0.3 }))
  const ferrule = mesh(new THREE.CylinderGeometry(R * 1.04, R * 1.04, 1.1, 14), std('#c8c6c0', 0.3, 0.9))
  ferrule.position.y = L / 2 + 0.55
  const eraser = mesh(new THREE.CylinderGeometry(R, R, 0.9, 14), std('#e58b8b', 0.8))
  eraser.position.y = L / 2 + 1.55
  const wood = mesh(new THREE.ConeGeometry(R, 1.6, 6), std('#e3c39a', 0.8))
  wood.rotation.x = Math.PI
  wood.position.y = -L / 2 - 0.8
  const lead = mesh(new THREE.ConeGeometry(R * 0.32, 0.5, 8), std('#2b2b2e', 0.5, 0.3))
  lead.rotation.x = Math.PI
  lead.position.y = -L / 2 - 1.36
  pencil.add(body, ferrule, eraser, wood, lead)
  pencil.rotation.set(Math.PI / 2, 0, 0)
  const pencilRig = new THREE.Group()
  pencilRig.add(pencil)
  pencilRig.rotation.y = -0.06
  pencilRig.position.set(NOTE_W / 2 + 1.1, R, 8.5)
  group.add(pencilRig)
  pick.push(pencil)

  onDesk(group, AT.x, AT.z, AT.ry)
  const shadow = blob(blobTex, NOTE_W + 5, NOTE_H + 5, 0.42)
  onDesk(shadow, AT.x, AT.z, AT.ry).position.y += 0.06

  for (const o of pick) o.traverse((x) => (x.userData.action = 'note'))

  // 손글씨 글꼴이 오면 글자까지 다시 그린다 — 방이 서는 것은 다른 사진과 같은 시한까지만 기다린다
  let settled = false
  const fontLoad = document.fonts?.load(`400 32px ${HAND}`, 'Realish typing room').catch(() => []) ?? Promise.resolve([])
  pending.push(
    Promise.race([fontLoad, new Promise((r) => window.setTimeout(r, PHOTO_TIMEOUT_MS))]).then(() => {
      settled = true
      // 시한이 먼저 오면 그림만 — 대체 글꼴로 쓴 글씨를 보이지 않는다(글꼴이 오면 아래에서 다시 그린다)
      draw(document.fonts?.check(`400 32px ${HAND}`, 'Realish') ?? true)
    }),
  )
  void fontLoad.then(() => {
    if (!settled) return
    draw(true)
    late()
  })

  group.updateMatrixWorld(true)
  const world = (x: number, y: number, z: number) => group.localToWorld(new THREE.Vector3(x, y, z))
  return {
    group,
    pick,
    /** 이름표 · 떠 있는 아이콘 자리 — 노트 위 한 뼘 */
    tagAt: world(0, 14, -2),
    /** 스탠드가 겨누는 곳 — 장 가운데 */
    aimAt: world(0, TOP, 0),
    /** 장의 네 귀(세계) — 카메라가 이 사각형을 화면 왼쪽 칸에 맞춘다 */
    corners: [world(-NOTE_W / 2, TOP, -NOTE_H / 2), world(NOTE_W / 2, TOP, -NOTE_H / 2), world(NOTE_W / 2, TOP, NOTE_H / 2), world(-NOTE_W / 2, TOP, NOTE_H / 2)],
    /** 노트가 놓인 방향(rad) — 내려다볼 때 장이 화면에 똑바로 서게 카메라도 그만큼 돈다 */
    yaw: AT.ry,
    /** 맨 위 장의 경첩(왼쪽 변) · 그 장 — 넘기는 움직임은 page 의 꼭짓점을 leaf 의 z 축 둘레로 만다 */
    leaf,
    page,
    /** 구긴 종이 */
    balls,
  }
}
