// 41-perspectives — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 양쪽 선언 · 관점 이름 · 패널 이름 · 레일 양끝 · 떠다니는 현장 낱말만.
// 패널 안 사진은 언어별 스틸(/stills/*.{ko,en}.webp) — 여기서 번역하지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  view: { field: l('현업 관점', 'FIELD VIEW'), dev: l('개발자 관점', 'DEVELOPER VIEW') },
  // 두 줄 — em 은 강조, dim0 · dim1 은 흐려지는 낱말, strange 는 낯선 낱말
  field: {
    l1: { pre: l('현업은 ', 'Field experts know '), em: l('업무', 'the work'), post: l('를 가장 잘 압니다.', ' best.') },
    l2: {
      a: l('하지만 ', 'But '),
      dim0: l('시스템 언어', 'system language'),
      b: l('와 ', ' and '),
      dim1: l('개발 프로세스', 'dev process'),
      c: l('는 ', ' feel '),
      strange: l('낯설게', 'foreign'),
      d: l(' 느껴집니다.', '.'),
    },
  },
  dev: {
    l1: { pre: l('개발자는 ', 'Developers know '), em: l('기술', 'the tech'), post: l('을 가장 잘 압니다.', ' best.') },
    l2: {
      a: l('하지만 제조 ', 'But the '),
      dim0: l('현장', 'shop floor'),
      b: l('의 복잡한 업무와 ', "'s tangled work and "),
      dim1: l('경험', 'hard-won know-how'),
      c: l('은 ', ' are '),
      strange: l('알기 어렵습니다.', 'hard to see.'),
      d: l('', ''),
    },
  },
  // FIELD · DEV 패널과 같은 순서
  panels: {
    field: [
      l('라인 밸런싱', 'Line balancing'),
      l('검사 지그', 'Inspection fixture'),
      l('로봇 용접 티칭', 'Robot teaching'),
      l('초음파 용착', 'Ultrasonic welding'),
      l('설비 진동 분석', 'Vibration analysis'),
    ],
    dev: [
      l('화면 상태 관리', 'UI state'),
      l('API 요청 처리', 'API requests'),
      l('서비스 계층', 'Service layers'),
      l('클라우드 구성', 'Cloud layout'),
      l('오류 모니터링', 'Error monitoring'),
    ],
  },
  rail: { field: l('현장', 'Field'), system: l('시스템', 'System') },
  // 캔버스 — 현장 쪽에 떠다니는 낱말 (시스템 쪽은 원래 코드 낱말)
  fieldTokens: [
    l('공정', 'process'),
    l('설비', 'equipment'),
    l('치수', 'dimension'),
    l('공차', 'tolerance'),
    l('불량', 'defect'),
    l('작업표준', 'work standard'),
    l('양산', 'mass production'),
    l('셋업', 'setup'),
    l('수율', 'yield'),
    l('가공', 'machining'),
    l('조립', 'assembly'),
    l('검사', 'inspection'),
    l('치공구', 'jigs & fixtures'),
    l('사이클타임', 'cycle time'),
    l('설비보전', 'maintenance'),
    l('라인밸런싱', 'line balancing'),
  ],
}
