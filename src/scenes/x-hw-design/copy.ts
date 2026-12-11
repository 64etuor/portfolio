// x-hw-design — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// CAD 도면이 실제로 띄우는 것만 — 부품 이름 · 치수 · 보기 토글 · 수치. 설명문은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  title: l('키오스크 HW 기구 설계', 'Kiosk hardware · mechanical design'),
  spec: l('뷰티 매장 · 스탠드형', 'Beauty retail · free-standing'),
  view: { assembled: l('조립', 'Assembled'), exploded: l('분해', 'Exploded') },
  hint: l('드래그 · 회전', 'Drag to orbit'),
  hero: l('부품 수', 'Part count'),
  // data.METRICS 와 같은 순서
  stats: [l('체결 나사', 'Fasteners'), l('조립 시간', 'Assembly time')],
  units: ['', l('분', ' min')],
  // data.CALLOUTS 와 같은 순서
  callouts: [
    l('카메라 모듈', 'Camera module'),
    l('디스플레이', 'Display'),
    l('브래킷 ×6 · 나사 24', 'Brackets ×6 · 24 screws'),
    l('후면 커버 · 나사 8', 'Rear cover · 8 screws'),
    l('컬럼 커버 · 나사 6', 'Column cover · 6 screws'),
    l('베이스 · 중량', 'Weighted base'),
  ],
  aria: l('키오스크 하드웨어 분해도: 부품 23개의 조립 · 분해 보기', 'Kiosk hardware exploded view: assembled and exploded views of 23 parts'),
}
