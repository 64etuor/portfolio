// 엔진 조각들이 함께 쥐는 것 — 바뀌지 않는 손잡이(렌더러 · 장면 · 방 · 판)와 프레임마다 읽고 쓰는 공유 상태.
import type * as THREE from 'three'
import type { Room, ZoneId } from '../room'
import type { Deck } from '../deck'
import type { HoverTarget, WorkspaceOptions } from '.'

export interface Pose {
  pos: THREE.Vector3
  quat: THREE.Quaternion
}

export interface Ctx {
  readonly opts: WorkspaceOptions
  readonly canvas: HTMLCanvasElement
  /** 페이지 층 · 화면 크기를 재는 상자 — 멈춰 둔 엔진을 새 작업실에 붙이면 바뀐다 */
  cssHost: HTMLElement
  readonly renderer: THREE.WebGLRenderer
  readonly scene: THREE.Scene
  readonly camera: THREE.PerspectiveCamera
  readonly deck: Deck
  readonly room: Room
  /** 다시 그릴 일이 있나(움직임이 없으면 그리지 않는다) · 그림자 지도를 다시 구울 일이 있나 */
  dirty: boolean
  shadowsDirty: boolean
  /** 화면 크기(px) · 폰 폭인가 */
  vw: number
  vh: number
  narrow: boolean
  /** 다가가 있는(가는) 물건 · 다 섰나 */
  zone: ZoneId | null
  arrived: boolean
  /** 포인터 아래: 물건(영역) · 창 — 그리고 메뉴 포커스로 밝힌 물건 */
  hover: HoverTarget | null
  highlighted: ZoneId | null
  /** 이름표를 걷을 물건(전화기 — 연락 카드가 열려 있다) */
  tagMute: HoverTarget | null
  /** 시화 · 스크래치 노트 앞에 서 있다(그 판독면 · 옆 화면이 덮는다) — 떠 있는 아이콘을 모두 걷는다 */
  held: boolean
  /** 시화 · 스크래치 노트로 날아가는 중 — 스탠드가 다 올 때까지 그것을 비춘다(영역은 zone · arrived 로 안다) */
  focusing: HoverTarget | null
  /** 엔진이 돈 시간(초) */
  clockT: number
  /**
   * 보드: 둘러볼 땐 3D 로 꽂힌 물건(폴라로이드 · 핀 · 실)이 보이고, 보드로 다가가는 동안 실제 페이지 사진이
   * 그 위로 스민다(0 = 물건 · 1 = 사진). 사진 평면은 핀 머리보다 앞에 있어 물건을 모두 덮는다.
   */
  boardShot: number
  /** 창 위쪽 가운데(세계 좌표) — 스탠드가 겨누고 이름표가 서는 자리 */
  readonly windowTop: THREE.Vector3
}
