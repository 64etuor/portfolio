// weld-thermal — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 장비 HMI 에 실제로 찍히는 것만 — 프로그램 이름 · 경로 · 조건 메모 · 계기 이름. 설명문 · 기능 나열은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  // PROGRAMS 와 같은 순서
  programs: [
    { name: l('전도형 용접', 'Conduction weld'), path: l('직선 심 120 mm', 'Straight seam 120 mm'), note: l('디포커스 +1.2 mm · 표면 용융 · 아스펙트비 < 1', 'Defocus +1.2 mm · surface melt · aspect < 1') },
    { name: l('키홀 용접', 'Keyhole weld'), path: l('곡선 심 140 mm', 'Curved seam 140 mm'), note: l('파워밀도 > 10⁶ W/cm² · 아스펙트비 ≈ 3 · He 실드', 'Power density > 10⁶ W/cm² · aspect ≈ 3 · He shield') },
    { name: l('심 용접', 'Seam weld'), path: l('윤곽 심 200 mm', 'Contour seam 200 mm'), note: l('점 피치 = 속도 / PRF · 기밀 심', 'Spot pitch = speed / PRF · hermetic seam') },
    { name: l('스티치 · 조건 창', 'Stitch · process window'), path: l('스티치 120 mm', 'Stitch 120 mm'), note: l('전도형 ↔ 키홀 경계 탐색 · 단면 · X선 CTQ 등록', 'Conduction ↔ keyhole boundary · section and X-ray CTQs logged') },
  ],
  meters: {
    prf: l('반복률 PRF', 'Rep. rate PRF'),
    pulse: l('펄스 폭', 'Pulse width'),
    travel: l('용접 속도', 'Weld speed'),
    defocus: l('디포커스', 'Defocus'),
    pitch: l('점 피치 · 중첩', 'Spot pitch · overlap'),
    seam: l('심 진행', 'Seam progress'),
    spatter: l('스패터', 'Spatter'),
  },
}
