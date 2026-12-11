// x-devops 데이터 — 서비스 · 리비전 · 지표의 수치 정본(그럴듯한 가짜). 시간은 timeline.ts, 글자는 copy.ts.
// 토폴로지 · 호스트 · 계정 · 리포 경로는 두지 않는다.

export const BG = '#05070a'

export const SERVICE = {
  /** 배포 전 리비전 · 첫 CI 실행 번호 */
  baseRev: 41,
  runBase: 418,
  /** az-a · az-b 각 2 */
  desired: 4,
  shas: ['a3f9c1e', '5d20b7f', 'e81c4a2', '9b7f03d', 'c46e1a8', '17d9e5b'],
  pytest: 312,
  /** 장면 1초 = 화면 60초(배포 구간 · 경과 시계) */
  simPerSec: 60,
} as const

/** CI 단계의 화면 소요(초) — deploy 는 ROLL × simPerSec */
export const STAGE_SIM = [11, 47, 6, 94, 18, 23] as const

export const METRICS = {
  rps: 152,
  errAlarm: 0.1,
  errMax: 0.12,
  p95Slo: 300,
  p95Max: 320,
  deploys30d: 46,
} as const

/** 비용(USD) — 이번 달 누적 · 월말 예측 · 예산 · 알람 비율 */
export const COST = { mtd: 318, forecast: 452, budget: 600, alarm: 0.8 } as const
