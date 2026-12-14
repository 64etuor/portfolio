// 페이지 ↔ 작업실 사이의 이어달리기 — 어느 물건에서 왔는지(돌아갈 때 카메라가 그 앞에서 출발한다).
//
// 페이지 위 막대의 「작업실」은 떠나기 전에 물건을 적어 두고, 작업실은 시작할 때 한 번 읽고 지운다.
// 필름이 끝나 넘어올 때(html[data-from-film])도 같은 길로 합친다: 컴퓨터 앞에서 출발.
import type { ZoneId } from './zones'

const KEY = 'pf-return-zone'
const ZONES: readonly ZoneId[] = ['computer', 'poster', 'board', 'clipboard', 'paper']

export function markReturn(zone: ZoneId) {
  try {
    sessionStorage.setItem(KEY, zone)
  } catch {
    /* storage blocked */
  }
}

export interface Return {
  zone: ZoneId
  /** 필름이 끝나 넘어왔다(화면은 꺼진 채로, 검은 덮개에서 시작) */
  film: boolean
}

/** 돌아온 물건이 적혀 있나 — 읽기만 한다(작업실에 드는 길을 정할 때, lib/desk/entry.ts) */
export function pendingReturn(): boolean {
  try {
    return ZONES.includes(sessionStorage.getItem(KEY) as ZoneId)
  } catch {
    return false
  }
}

/** 작업실이 시작할 때 — 돌아온 물건(없으면 null). 읽으면 지운다. */
export function takeReturn(): Return | null {
  let zone: string | null = null
  try {
    zone = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
  } catch {
    /* storage blocked */
  }
  if (document.documentElement.dataset.fromFilm === '1') {
    delete document.documentElement.dataset.fromFilm
    return { zone: 'computer', film: true }
  }
  return ZONES.includes(zone as ZoneId) ? { zone: zone as ZoneId, film: false } : null
}
