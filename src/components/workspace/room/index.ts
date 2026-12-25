import { buildMumu } from './mumu'
// 작업실 세트 — 단위는 cm. y 위, 뒷벽은 z = 0 평면(앞 = +z), 책상 윗면은 y = 74.
//
// 책상 위: 왼쪽 벽에 기댄 클립보드(스킬), 옛 올인원 컴퓨터(포트폴리오 필름), 키보드 · 마우스, 탁상시계,
// 가운데 이력서 종이 더미(이력서), 오른쪽 스탠드 · 머그 · 화분. 벽: 간트 포스터(프로젝트) · 코르크 보드(장면).
// 왼쪽 화면 밖의 창(그림자만 드리우는 가림막)으로 햇빛이 들어와 창살 그림자가 벽과 책상에 진다.
// 뒷벽 오른쪽엔 진짜 창이 있다 — 누르면 밖이 노을을 지나 밤으로(또는 아침으로) 바뀌고, 방의 빛이 따라간다.
//
// 「면(surface)」은 실제 페이지가 켜질 자리다: 자기 좌표 XY 평면, +z 가 앞(보는 쪽), 가운데가 원점.
import * as THREE from 'three'
import type { ZoneId } from '@/lib/desk/zones'
import type { Flagpole } from '../flag'
import type { Steam } from '../steam'
import { createKit } from './kit'
import { buildShell } from './shell'
import { buildComputer } from './computer'
import { buildPaper } from './paper'
import { buildClipboard } from './clipboard'
import type { HoloItem } from './holo'
import { buildLamp } from './lamp'
import { buildProps } from './props'
import { buildWall } from './wall'
import { buildPoem } from './poem'
import { buildNote } from './note'
import { buildShelf, SHELF_AT, SHELF_TOP } from './shelf'
import { buildWindow } from './window'
import { batchStatic } from './batch'
import { buildClock, type DeskClock } from './clock'
import { buildTurntable, type Turntable } from './turntable'
import { buildOrganizer } from './organizer'
import { buildPrinter3d } from './printer3d'
import { buildCabinet, type NameCard, type Phone } from './cabinet'

export type { ZoneId }
export { SCREEN_R_FRAC } from './constants'

export interface Surface {
  id: ZoneId
  /** 내용 평면의 자리(자기 좌표 XY, +z 앞) */
  anchor: THREE.Object3D
  /** 내용 평면의 크기(cm) */
  w: number
  h: number
  /** 미리보기 인쇄물(실제 페이지가 켜지면 사라진다) */
  preview: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  previewCanvas: HTMLCanvasElement
  previewTex: THREE.CanvasTexture
  /** 실제 페이지 자리 — 투명으로 뚫어 뒤의 CSS 층(iframe)을 보이게 하는 구멍 */
  hole: THREE.Mesh
  /** 누르면 이 자리로 다가가는 물건들 */
  pickables: THREE.Object3D[]
  /** 다가갔을 때 내용 아래로 더 담을 높이(cm) — 컴퓨터는 턱의 다이얼까지 */
  frameBelow?: number
  /** 면 오른쪽에 함께 담을 폭(이력서 옆의 전체 이력서 더미) */
  frameRight?: number
  /** 다가가면 위 막대 아래 화면 높이를 꽉 채운다(옆 여백 · 아래 안내 무시) — 종이를 전체 화면으로 */
  fill?: boolean
  /** 실제 페이지가 켜지면 숨길 것(핀 · 폴라로이드) */
  extras: THREE.Object3D[]
  /** 다가갔을 때 카메라가 비껴 서는 정도(0 = 정면) */
  tilt: number
  /** 다가갔을 때 비껴 보는 각(라디안) — 가로(yaw, 세상 위축) · 내려다봄(pitch) */
  view?: { yaw: number; pitch: number }
}

export interface Room {
  root: THREE.Group
  surfaces: Record<ZoneId, Surface>
  /** 스탠드 전구 위치 · 갓 안 전구(밝기 조절) */
  lampHead: THREE.Object3D
  /** 관절 스탠드 — 엔진이 겨냥점에 맞춰 팔 전체를 움직인다 */
  lampRig: { root: THREE.Group; head: THREE.Group; shoulderY: number; reach: number; pose(yaw: number, r: number, h: number): void }
  lampTarget: THREE.Object3D
  bulb: THREE.MeshStandardMaterial
  /** 모니터 화면(빛 · 스크린 밝기) */
  screenGlowAt: THREE.Vector3
  /** 그림자만 드리우는 창 가림막 */
  windowCaster: THREE.Object3D
  /** 창 밖 하늘(uT: 0 낮 · 1 밤) · 블라인드(0..1 내려온 정도) · 누르면 낮/밤이 바뀌는 것들 */
  sky: THREE.ShaderMaterial
  /** 창 유리 — 비 · 눈이 내리는 동안 엔진이 이 둘레만 다시 그린다 */
  windowGlass: THREE.Object3D
  setBlind(k: number): void
  windowPick: THREE.Object3D[]
  /** 책장(블로그) — 누를 것들 · 뽑히는 책 · 이름표 자리(세계 좌표) */
  /** 책상 위 시화 액자 — 인쇄면(누를 것) · 테 바깥 폭 · 이름표 자리 */
  poem: ReturnType<typeof buildPoem>
  /** 스크래치 노트(만든 웹사이트) — 누를 것 · 이름표 · 겨눌 곳 · 장의 네 귀 */
  note: ReturnType<typeof buildNote>
  mumu: ReturnType<typeof buildMumu>
  organizer: ReturnType<typeof buildOrganizer>
  catalog: ReturnType<typeof buildPrinter3d>
  shelf: { pick: THREE.Object3D[]; book: THREE.Object3D; tagAt: THREE.Vector3 }
  /** 프린터 옆에 이미 뽑혀 있는 전체 이력서 더미 — 윗장 인쇄면 캔버스 · 이름표 자리 */
  stack: { top: THREE.Object3D; canvas: HTMLCanvasElement; tex: THREE.Texture; topMat: THREE.MeshStandardMaterial; tagAt: THREE.Vector3 }
  /** 벽걸이 국기 꽂이(언어) — 창 오른쪽 벽 */
  flag: Flagpole
  /** 머그 위 김 */
  steam: Steam
  /** 머그 — 커피 수면(합치지 않고 따로 둔다 · 첫 화면을 찍을 때 숨긴다) · 머그 무리 · 입구 가운데(세계 좌표) */
  mug: { coffee: THREE.Mesh; group: THREE.Group; rim: THREE.Vector3 }
  /** 책상 위 LCD 시계(한국 시간) — step() 이 초가 바뀌면 화면을 다시 그리고 true */
  clock: Pick<DeskClock, 'face' | 'body' | 'round' | 'step'>
  /** 책장 위 턴테이블 — 누르면 판이 돌고 바늘이 내려앉아 음악(엔진의 bgm)이 흐른다 */
  turntable: Turntable
  /** 책상 왼쪽 수납장 위 다이얼 전화기 — 누르면 벨이 울리고 연락 카드(메일 쓰기)가 열린다 */
  phone: Phone
  card: NameCard
  /** 클립보드 앞 홀로그램 투영기 — 클립보드(iframe)에서 고른 장면들이 떠오른다 · 언어마다 장면 스틸 */
  holo: {
    /** 투영기 전체(원판 · 고리 · 큰 화면) — 부분 다시 그리기의 범위 */
    group: THREE.Group
    step(dt: number, reduced: boolean, playing: boolean): boolean
    setItems(items: HoloItem[], focus: number | null): void
    setLocale(locale: 'ko' | 'en'): void
    /** 0 낮 · 1 밤 — 홀로그램이 뒤를 덮는 정도(낮엔 흰 벽 위에서도 청록으로 서게) */
    setNight(e: number): void
    /** 작업실을 떠나 멈춰 둔다 — 재생 중인 장면 화면을 내린다 */
    rest(): void
  }
  /** 밤이면 종이 더미 밑장도 밤 페이지(어두운 종이) 색으로 — 맨 위 장(사진)과 어긋나지 않게 */
  setPaperNight(k: number): void
  /** 종이 위 사진의 톤(낮 = 실물 종이 크림 · 밤 = 그대로) */
  photoTint(out: THREE.Color): THREE.Color
  /** 이력서 프린터 — set(0..1) 로 종이를 뽑아 낸다 */
  printer: { pick: THREE.Object3D[]; readonly k: number; set(k: number): void; rest<T>(fn: () => T): T }
  /** 책상 위 종이 묶음 — 종이 없는 책상을 찍을 때 잠깐 숨긴다 */
  paperObjects: THREE.Object3D[]
  /** 컴퓨터 턱의 필름 다이얼(되감기 · 재생 · 소리) */
  /** 처음 둘러볼 때 카메라가 맞출 상자(세계 좌표) */
  overview: THREE.Box3
  /** 실사 재질이 다 들어왔다(실패한 것은 캔버스 결로 남는다) */
  ready: Promise<void>
  /** ready 뒤에 늦게 들어온 사진 · 글꼴이 바꿔 끼워졌다 — 한 번 다시 그린다 */
  onLate(f: () => void): void
  dispose(): void
}

export function buildRoom(): Room {
  const root = new THREE.Group()
  const kit = createKit(root)
  // 물건을 짓는 순서는 그대로 둔다(같은 순서로 만들어야 재질 · 물체 번호와 그리는 차례가 예전과 같다)
  const { wallMap } = buildShell(kit)
  const computer = buildComputer(kit)
  const mumu = buildMumu(kit)
  const paper = buildPaper(kit, computer)
  const clipboard = buildClipboard(kit)
  const { lampHead, lampRig, lampTarget, bulbMat } = buildLamp(kit)
  const { steam, coffee, mug, rim } = buildProps(kit)
  const poem = buildPoem(kit)
  const wall = buildWall(kit)
  const shelf = buildShelf(kit)
  const { flag, sky, setBlind, winPick, windowCaster, blind, coplanar, glass } = buildWindow(kit, wallMap)
  const clock = buildClock(kit)
  // 책장 위판 왼쪽 — 꽃병은 오른쪽으로 비켜 있다
  const turntable = buildTurntable(kit)
  turntable.root.position.set(SHELF_AT.x - 9, SHELF_TOP, SHELF_AT.z + 0.1)
  root.add(turntable.root)
  turntable.tagAt.set(SHELF_AT.x - 9, SHELF_TOP + 24, SHELF_AT.z)
  // 책장 오른쪽 — 보조 테이블 위 3D 프린터(맨 끝에 짓는다: 앞의 물건들 번호 · 그리는 차례가 그대로)
  const organizer = buildOrganizer(kit)
  const catalog = buildPrinter3d(kit)
  // 책상 왼쪽 — 세로형 수납장 · 그 위 전화기(역시 맨 끝에)
  const { phone, card } = buildCabinet(kit)
  // 클립보드 앞 — 스크래치 노트(맨 끝에)
  const note = buildNote(kit)

  const surfaces: Record<ZoneId, Surface> = {
    computer: computer.surface,
    poster: wall.poster,
    board: wall.board,
    clipboard: clipboard.surface,
    paper: paper.surface,
  }
  for (const s of Object.values(surfaces)) for (const p of s.pickables) p.traverse((o) => (o.userData.zone = s.id))

  // 움직이지 않는 것은 재질별로 한 메시로 합친다(그리기 호출 수) — 아래는 합치지 않고 그대로 두는 것들:
  batchStatic(
    root,
    [
      lampRig.root, // 스탠드 — 팔 전체가 겨냥점을 따라 움직인다
      poem.hit,
      mumu.hit,
      organizer.hit,
      ...catalog.pick,
      ...catalog.moving,
      shelf.book, // 블로그 책 — 호버 · 누르면 빠져나온다
      flag.root, // 국기 — 천이 펄럭이고 기를 바꿔 단다
      blind, // 블라인드 — 낮밤 · 호버에 천 길이가 바뀐다
      winPick[0], // 창 몰딩 — 엔진이 이것의 상자로 창 위 자리를 잰다
      ...coplanar, // 창턱 · 벽 두께 아랫면 — 같은 평면이라 정점을 구우면 어느 쪽이 보일지가 바뀐다
      paper.printerBody, // 프린터 — 출력 중 떤다
      ...paper.paperObjects, // 종이 묶음 — 출력되어 움직이고, 종이 없는 책상을 찍을 때 숨긴다
      clipboard.holo.group, // 홀로그램 투영기 — 돌고 장면이 바뀐다
      steam.mesh, // 김
      coffee, // 커피 수면 — 첫 화면을 찍을 때(빈 잔) 숨긴다
      clock.clock, // 탁상시계 — 화면이 초마다 바뀐다
      ...turntable.moving, // 턴테이블의 판 · 톤암 · 불빛 — 돌고 움직이고 켜진다
      phone.handset, // 전화 수화기 — 벨이 울리면 받침 위에서 떤다
      card.top, // 맨 앞 명함 — 명함을 보면 꽂이에서 뽑혀 올라온다
      note.leaf, // 노트 맨 위 장 — 넘기는 움직임은 이 장의 꼭짓점을 만다
      ...Object.values(surfaces).map((s) => s.anchor), // 실제 페이지 자리(미리보기 · 구멍) — 엔진이 따로 켜고 끈다
    ],
    // 물건을 따로 쥔 목록 — 같은 목록끼리만 합치고 목록엔 합친 메시가 대신 든다(누르기 · 함께 숨기기가 그대로)
    [winPick, note.pick, shelf.pick, flag.pick, turntable.pick, phone.pick, card.pick, ...Object.values(surfaces).flatMap((s) => [s.pickables, s.extras])],
  )

  const screenGlowAt = new THREE.Vector3()
  root.updateMatrixWorld(true)
  surfaces.computer.anchor.localToWorld(screenGlowAt.set(0, 0, 18))

  return {
    root,
    surfaces,
    lampHead,
    lampRig,
    // 사진 · 글꼴은 저마다 시한이 있어 늘 끝난다. 하나가 실패해도(그리기 오류 등) 방은 선다
    ready: Promise.allSettled(kit.pending).then(() => undefined),
    onLate: kit.onLate,
    lampTarget,
    bulb: bulbMat,
    screenGlowAt,
    windowCaster,
    sky,
    windowGlass: glass,
    setBlind,
    windowPick: winPick,
    stack: paper.stack,
    shelf,
    poem,
    note,
    mumu,
    organizer,
    catalog,
    flag,
    steam,
    mug: { coffee, group: mug, rim },
    clock: { face: clock.face, body: clock.body, round: clock.round, step: clock.step },
    turntable,
    phone,
    card,
    holo: clipboard.holo,
    printer: paper.printer,
    paperObjects: paper.paperObjects,
    setPaperNight: paper.setPaperNight,
    photoTint: paper.photoTint,
    // 오른쪽 끝 = 벽걸이 깃대에 걸린 성조기(더 긴 기)의 끝
    overview: new THREE.Box3(new THREE.Vector3(-146, 16, 0), new THREE.Vector3(250, 186, 72)),
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        ;(Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose())
      })
      kit.dispose()
      flag.dispose()
    },
  }
}
