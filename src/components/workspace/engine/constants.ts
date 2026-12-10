// 작업실 엔진의 고정 값 — 카메라 · 페이지 층 · 빛 · 출력의 빠르기와 크기.
import * as THREE from 'three'
import { PREVIEW_FRAMES } from '@/lib/desk/previews'
import type { ZoneId } from '../room'

export const FOV = 32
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
export const PRINT_S = 2.6
