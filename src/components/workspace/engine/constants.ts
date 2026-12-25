// 작업실 엔진의 고정 값 — 카메라 · 페이지 층 · 빛 · 출력의 빠르기와 크기.
import * as THREE from 'three'
import { PREVIEW_FRAMES } from '@/lib/desk/previews'
import type { ZoneId } from '../room'

export const FOV = 32
/** 이 폭(px)보다 좁으면 스크래치 노트를 위 칸에, 옆 화면을 아래에 둔다(Workspace.module.css .sites 의 미디어 질의와 같은 값) */
export const NOTE_SPLIT = 760
/** 영역별 iframe 폭(px) — 넓은 화면(미리보기 사진과 같은 크기) · 폰. 높이는 면의 비율을 따른다 */
export const FRAME_W: Record<ZoneId, [number, number]> = {
  computer: [PREVIEW_FRAMES.computer.w, 640],
  poster: [PREVIEW_FRAMES.poster.w, 960],
  board: [PREVIEW_FRAMES.board.w, 640],
  clipboard: [PREVIEW_FRAMES.clipboard.w, 430],
  paper: [PREVIEW_FRAMES.paper.w, 430],
}
/** 실제 페이지가 그려진 뒤 미리보기 사진에서 넘어가는 빠르기(감쇠 계수) */
export const LIVE_FADE = 5
/** 둘러보기 시점: 정면에서 조금 오른쪽 위 */
export const VIEW_DIR = new THREE.Vector3(0.1, 0.3, 1).normalize()
/** 낮 ⇄ 밤이 넘어가는 시간(초) */
export const DAYNIGHT_S = 1.2
/** 둘러볼 때 배경을 끌어 돌릴 수 있는 가로 · 세로 각(라디안) */
export const ORBIT_YAW = 0.32
export const ORBIT_PITCH = 0.12
/** 이력서 출력 — 프린터에서 뽑혀 나와 책상에 앉기까지(초) */
export const PRINT_S = 3.8

// ── 프레임 ────────────────────────────────────────────────
/** 한 프레임에 밀 수 있는 가장 긴 시간(초) — 탭이 멈췄다 돌아와도 한 번에 튀지 않게 */
export const MAX_DT = 0.05
/** 머그의 김을 다시 그리는 간격(초) — 초당 30장 */
export const STEAM_DT = 1 / 30
/** 필름에서 돌아와 꺼진 화면이 다시 켜지는 시간(초) */
export const SCREEN_ON_S = 1.2

// ── 카메라 ────────────────────────────────────────────────
/** 포인터 시차가 따라오는 빠르기(감쇠 계수) */
export const PARALLAX_RATE = 2.5
/** 끌어 돌린 각이 따라오는 빠르기(감쇠 계수) — 움직임 줄이기면 거의 바로 */
export const ORBIT_RATE = 7
export const ORBIT_RATE_REDUCED = 30
/** 비행 시간(초) — 실제로는 거리에 따라 0.75–1.25 배 */
export const FLY_S = {
  /** 물건 앞으로 */
  focus: 1.05,
  /** 둘러보기로 물러남 */
  overview: 1.0,
  /** 크게 보기로 파고듦 */
  dive: 0.85,
  /** 프린터를 내려다보는 자리로 */
  printWatch: 1.0,
  /** 첫 방문: 머그 클로즈업(첫 화면의 커피 오프닝)에서 방 전체로 물러남 — 거리로 늘이지 않고 꼭 이만큼 */
  opening: 2.6,
  /** 페이지 · 필름에서 돌아옴: 그 물건 앞에서 물러나며 시작 */
  back: 1.5,
  backFilm: 2.4,
} as const
/** 돌아왔을 때 물러나기 시작하기까지(ms) — 페이지는 얹어 둔 화면이 물건에 타고 함께 물러나니 곧바로, 필름은 화면이 꺼진 채 잠깐 머문다 */
export const BACK_DELAY_MS = { page: 80, film: 500 } as const

// ── 페이드 ────────────────────────────────────────────────
/** 켜짐 · 꺼짐: 이보다 크게 남았으면 아직 움직이는 중(보임 문턱도 같다) · 이보다 가까우면 끝으로 붙인다 */
export const FADE_EPS = 0.001
export const FADE_SNAP = 0.002
/** 보드로 다가가는 동안 사진이 스미는 빠르기(감쇠 계수) */
export const BOARD_SHOT_RATE = 3.5
/** 언어가 바뀔 때 이전 사진이 흐려 사라지는 시간(초) — 낮밤은 DAYNIGHT_S */
export const LOCALE_FADE_S = 0.6
