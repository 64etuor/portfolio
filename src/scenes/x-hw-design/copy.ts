// x-hw-design — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// CAD 도면이 실제로 띄우는 것만 — 부품 이름 · 치수 · 단계 토글 · 수치. 설명문은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  title: l('키오스크 HW 기구 설계', 'Kiosk hardware · mechanical design'),
  spec: l('뷰티 매장 · 스탠드형', 'Beauty retail · free-standing'),
  view: { assembled: l('조립', 'Assembled'), exploded: l('분해', 'Exploded') },
  stage: {
    proto: l('프로토타입', 'Prototype'),
    protoDate: l('2025.12–2026.03', '2025.12–2026.03'),
    prod: l('양산 설계', 'Production'),
    prodDate: l('2026.11 –', '2026.11 –'),
  },
  hint: l('드래그 · 회전', 'Drag to orbit'),
  hero: { proto: l('부품 수 · 프로토타입', 'Part count · prototype'), prod: l('부품 수 · 양산 목표', 'Part count · production target') },
  heroFrom: l('프로토타입', 'Prototype'),
  // data.METRICS 와 같은 순서
  stats: [l('체결 나사', 'Fasteners'), l('조립 시간', 'Assembly time'), l('원가 지수', 'Cost index')],
  units: ['', l('분', ' min'), ''],
  // data.CALLOUTS 와 같은 순서
  callouts: [
    { proto: l('카메라 모듈', 'Camera module'), prod: l('카메라 모듈', 'Camera module') },
    { proto: l('디스플레이', 'Display'), prod: l('디스플레이', 'Display') },
    { proto: l('브래킷 ×6 · 나사 24', 'Brackets ×6 · 24 screws'), prod: l('일체형 프레임 · 절곡 4', 'One-piece frame · 4 bends') },
    { proto: l('후면 커버 · 나사 8', 'Rear cover · 8 screws'), prod: l('후면 커버 · 스냅핏 + 나사 2', 'Rear cover · snap-fit + 2 screws') },
    { proto: l('컬럼 커버 · 나사 6', 'Column cover · 6 screws'), prod: l('컬럼 커버 · 나사 2', 'Column cover · 2 screws') },
    { proto: l('베이스 · 중량', 'Weighted base'), prod: l('베이스 · 중량', 'Weighted base') },
  ],
  aria: l(
    '키오스크 하드웨어 분해도: 프로토타입에서 양산 설계로, 부품 수 23에서 목표 14로',
    'Kiosk hardware exploded view: prototype to production design, part count from 23 to a target of 14',
  ),
}
