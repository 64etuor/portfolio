// x-robot-teach — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 티칭 펜던트에 실제로 찍히는 것만 — TP 주석 · 스팟 단계 · 모드 · 키. 설명문은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  title: l('스팟 용접 로봇 티칭', 'Spot-weld robot teaching'),
  // LINES 와 같은 순서 — TP 라인 주석(없으면 빈 칸)
  lines: [
    l('접근 — 플랜지 끝', 'approach — flange end'),
    l('', ''),
    l('가압→통전→유지', 'squeeze→weld→hold'),
    l('', ''),
    l('박판 저전류', 'thin sheet, low current'),
    l('', ''),
    l('본딩', 'bonding'),
    l('건 후퇴', 'gun retract'),
    l('홈 복귀', 'return home'),
    l('', ''),
  ],
  pointLabel: l('교시점', 'Taught point'),
  phase: {
    move: l('이동', 'move'),
    squeeze: l('가압', 'squeeze'),
    current: l('통전', 'weld'),
    hold: l('유지', 'hold'),
  },
  mode: { auto: l('AUTO', 'AUTO'), step: l('T1 · 스텝', 'T1 · STEP') },
  bwd: l('◀ BWD', '◀ BWD'),
  fwd: l('FWD ▶', 'FWD ▶'),
  jog: l('교시점을 눌러 이동', 'Click a point to jog'),
  aria: l('6축 로봇이 교시점 P[1]~P[5]를 따라 스팟 용접하는 3D 장면', '3D scene: a 6-axis robot spot-welding along taught points P[1]–P[5]'),
}
