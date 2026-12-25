// 멈춰 둔 작업실 엔진 — 페이지로 넘어갈 때 방을 치우지 않고 이 탭에 하나 남겨 두었다가, 돌아오면 다시 붙인다
// (방 짓기 · 셰이더 · 텍스처 올리기 · 데우기를 다시 하지 않는다). three 를 싣지 않는다 — 셸(DeskShell)이 경로마다 부른다.
import type { WorkspaceEngine } from './engine'

/** 이만큼 돌아오지 않으면 치운다 — 오래 읽는 페이지 동안 GPU 메모리를 쥐고 있지 않게 */
export const PARK_MS = 10 * 60_000

/** 자기 WebGL 을 쓰는 길(필름 · 장면) — 그리로 가면 멈춰 둔 방을 치운다(GPU 메모리 · 컨텍스트 수를 다투지 않게).
 *  벽의 간트 차트(/s/gantt-cpm)는 2D 라 남겨 둔다 */
const HEAVY = /^\/(film(\/|$)|s\/(?!gantt-cpm(\/|$)))/

let parked: { engine: WorkspaceEngine; timer: number } | null = null

/** 이 기기에서 멈춰 두어도 되나 — 메모리가 작다고 알리는 기기는 늘 치운다 */
export function canPark() {
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  return mem === undefined || mem >= 4
}

export function park(engine: WorkspaceEngine) {
  dropParked()
  engine.park()
  parked = { engine, timer: window.setTimeout(dropParked, PARK_MS) }
}

/** 멈춰 둔 엔진을 넘겨받는다(없으면 null) — 받은 쪽이 붙이거나 치운다 */
export function takeParked(): WorkspaceEngine | null {
  if (!parked) return null
  const { engine, timer } = parked
  window.clearTimeout(timer)
  parked = null
  return engine
}

export function dropParked() {
  if (!parked) return
  const { engine, timer } = parked
  window.clearTimeout(timer)
  parked = null
  engine.dispose()
  // 담아 둔 재질 그림도 놓는다 — 다음에 새로 지을 땐 다시 그린다
  engine.forgetDrawings()
}

/** 경로가 바뀌었다 — 자기 WebGL 을 쓰는 페이지면 멈춰 둔 방을 치운다 */
export function onRoute(pathname: string) {
  if (HEAVY.test(pathname)) dropParked()
}

/** 떠나는 길이 자기 WebGL 을 쓰는 페이지인가 */
export function heavyRoute(pathname: string) {
  return HEAVY.test(pathname)
}
