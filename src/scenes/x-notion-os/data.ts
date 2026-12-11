// Notion 조직 운영 OS 씬 — 도메인 사실 · 개수 · 배치 수치(글자는 copy.ts, 시각은 timeline.ts).
// 사실 출처: src/scenes/gantt-cpm/data.ts (p-notion) — 7개 하위 시스템 · SSOT 원칙 · 1인 구축 · 운영 중.
// 문서 조각 수 · 패킷 수는 시각 텍스처일 뿐 성과 수치가 아니다.

export const BG = '#05060a'

/** 하위 시스템 — copy.ts COPY.modules 와 같은 순서. */
export const MODULES = ['ssot', 'docs', 'backlog', 'decision', 'okr', 'runbook', 'integrations'] as const
export type ModuleId = (typeof MODULES)[number]

/** 정본 수치: 하위 시스템 수. */
export const SUBSYSTEMS = MODULES.length

/** 흩어진 문서 조각 수. */
export const FRAGMENTS = 132
/** 정착 뒤에도 먼 곳에서 흘러드는 조각 수(앞쪽 n 개를 재사용). */
export const AMBIENT_FRAGS = 14

/** 코어 페이지 스택 층 수 — 조각이 도착할수록 쌓인다. */
export const CORE_LAYERS = 11
export const CORE_LAYER_GAP = 0.13

/** 궤도 — 링 평면은 x 축으로 기울인다. speed 는 rad/s. */
export const ORBIT = { r: 5.6, tilt: 0.3, speed: 0.045 } as const

/** 링크 곡선(코어 → 모듈) 아치 높이 · 분할. */
export const LINK = { lift: 1.3, segs: 40 } as const
/** 링크 하나당 작업 패킷 수(짝수 = 코어→모듈, 홀수 = 모듈→코어). */
export const PACKETS_PER_LINK = 3
export const PACKET_TRAIL = 3

/** 카메라 주시점 · 선택 모듈이 나오는 자리(카메라 기준: 앞 거리, 오른쪽, 위). */
export const CAMERA = { target: [0, 0.25, 0] as const, front: { dist: 8.2, right: -1.9, up: -0.25 } } as const

/** 클릭 판정 반경(모듈 크기 배수). */
export const PICK_RADIUS = 0.95

export const HAZE = 520
