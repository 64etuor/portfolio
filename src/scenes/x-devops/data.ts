// x-devops 데이터 — 플랫폼 · 리비전 · 지표의 수치 정본(그럴듯한 가짜). 시간은 timeline.ts, 글자는 copy.ts.
// 일반 참조 아키텍처만 — 호스트 · 계정 · 리포 경로 · 실제 네트워크 구성은 두지 않는다.

export const BG = '#05070a'

export type Az = 0 | 1
export type ActKind = 'apply' | 'deploy' | 'incident' | 'bad'
/** terraform 기호 — + 생성 · ~ 제자리 수정 · - 삭제 */
export type TfOp = '+' | '~' | '-'

export const SERVICE = {
  /** 처음 돌던 태스크 정의 리비전 */
  baseRev: 41,
  /** AZ 마다 desired 태스크 */
  perAz: 2,
  /** AZ 마다 자리 — maximumPercent 200 */
  slotsPerAz: 4,
  /** 처음 DB primary 가 있는 AZ(az-b) */
  dbPrimary: 1 as Az,
  /** 배포 회로 차단기 — 실패 태스크가 이만큼이면 롤백 */
  breaker: 3,
  tests: 312,
  /** 장면 1초 = 운영 시계 30초(박자 시각 표기) */
  sim: 30,
  shas: ['a3f9c1e', '5d20b7f', 'e81c4a2', '9b7f03d', 'c46e1a8', '17d9e5b', '0c8e2f4', 'b52a9d1'],
} as const

/** terraform 한 줄 = 3D 자원 하나(copy.tf.lines 와 같은 순서) · 자원 수.
 * 이미 있던 것(VPC · public · data 서브넷과 db subnet group · DB primary · 옛 EC2)은 줄이 없다.
 * 첫 apply 가 새 플랫폼을 세우고, 대상이 정상이 되어 DNS 를 옮긴 뒤 두 번째 apply 가 옛 EC2 를 지운다 */
export const TF: readonly { op: TfOp; n: number }[] = [
  { op: '+', n: 2 },
  { op: '~', n: 1 },
  { op: '+', n: 1 },
  { op: '+', n: 4 },
  { op: '+', n: 3 },
  { op: '+', n: 2 },
  { op: '+', n: 2 },
  { op: '-', n: 1 },
]
/** TF 줄 번호 — 3D 자원과 잇는 이름 */
export const TF_IDX = { app: 0, db: 1, nat: 2, vpce: 3, alb: 4, ecs: 5, alarms: 6, legacy: 7 } as const
/** NAT 가 있는 AZ — 하나만 둔다(비용). 이미지 · 로그는 VPC 엔드포인트로 가니 이 AZ 가 끊겨도 대체 태스크는 뜬다 */
export const NAT_AZ: Az = 0

export const METRICS = {
  /** 평상시 p95(ms) · SLO · 용량이 반으로 줄었을 때의 정점 */
  p95: 184,
  p95Slo: 300,
  p95Peak: 412,
  /** 평상시 5xx(%) · 알람 문턱(1분 평균 %) */
  err: 0.02,
  errAlarm: 1,
  /** 가용성 SLO(%) · 30일 오류 예산 남은 몫(%) — 줄어드는 몫은 5xx 를 시간으로 적분해 구한다 */
  slo: 99.9,
  budget0: 74.6,
  /** DB 를 거치는 요청의 몫 — primary 가 없는 동안 이만큼이 5xx(읽기 복제본 없음) */
  dbShare: 0.62,
  /** 1분 평균 창(장면 초) = 60 / SERVICE.sim */
  window: 2,
  /** 새 태스크가 막 받기 시작할 때 데워지는 지연(ms) */
  warm: 16,
} as const

/** Fargate 시간당 비용(USD) — 태스크 하나 2 vCPU · 4 GB. 이미지를 받기 시작한 때부터 멈출 때까지 과금 */
export const FARGATE = { vcpu: 2, gb: 4, vcpuH: 0.04048, gbH: 0.004445 } as const
export const TASK_HOURLY = FARGATE.vcpu * FARGATE.vcpuH + FARGATE.gb * FARGATE.gbH
