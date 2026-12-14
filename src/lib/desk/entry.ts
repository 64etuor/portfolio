// 작업실(/)에 들어오는 길 — 첫 화면(커피 오프닝 · 웰컴 드링크)을 언제 쓰는지 여기 한 곳에서 정한다.
//
//  welcome — 이 탭에서 처음 작업실에 든다: 커피가 차오르고 인사가 뜬 뒤 머그에서 물러난다
//  return  — 페이지(위 막대 「작업실」) · 필름 끝에서 이어 넘어온다: 떠 둔 화면 · 검은 덮개가 덮고 있고, 그 물건 앞에서 물러난다
//  revisit — 그 밖에 다시 든다(뒤로 가기 · 링크 · 새로 고침): 방 색 덮개가 걷히며 이미 선 방이 드러난다 — 커피도 인사도 다시 뜨지 않는다
//
// 「이 탭에서 처음」은 방이 한 번 손에 들어온 때(Workspace goLive) 적는다 — 커피가 차는 중에 떠났으면 다음에 다시 맞는다.
// 저장소가 막혔으면 매번 처음으로 친다(예전과 같다).
import { isOpeningCapture } from './opening'
import { pendingReturn } from './handoff'

export type DeskEntry = 'welcome' | 'return' | 'revisit'

/** 부트 스크립트(opening.ts openingBoot)도 이 이름을 글로 따라 쓴다 */
export const WELCOMED_KEY = 'pf-welcomed'

export function markWelcomed() {
  try {
    sessionStorage.setItem(WELCOMED_KEY, '1')
  } catch {
    /* storage blocked */
  }
}

function welcomed() {
  try {
    return sessionStorage.getItem(WELCOMED_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * 지금 작업실에 드는 길 — 읽기만 한다(돌아온 물건 · 필름 표시는 Workspace 가 takeReturn 으로 읽고 지운다).
 * 서버에선 늘 welcome(첫 HTML 은 첫 화면을 그린다 — 새로 고침의 revisit 은 부트 스크립트가 첫 페인트 전에 가린다)
 */
export function deskEntry(): DeskEntry {
  if (typeof document === 'undefined') return 'welcome'
  const d = document.documentElement.dataset
  if (d.fromFilm === '1' || d.deskHandoff || pendingReturn()) return 'return'
  if (isOpeningCapture()) return 'welcome'
  return d.deskEntry === 'revisit' || welcomed() ? 'revisit' : 'welcome'
}
