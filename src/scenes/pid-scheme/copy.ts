// pid-scheme — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// ISA-5.1 P&ID 도면에 실제로 적히는 것만 — 표제란 · 태그 번호 · 라인/계기 라벨 · 범례 · 계기 데이터시트. 도면 설명문 · 전후 비교 흐름은 두지 않는다.

import { l, type L } from '../_host/copy'

/** 상세 패널(계기 데이터시트)의 한 칸 — 문단 · 목록 · 설정값 칩 중 하나 이상 */
interface Sec {
  h: L
  p?: L
  li?: L[]
  chips?: string[]
}

interface Panel {
  tag: L | string
  title: L | string
  type: L | string
  secs: Sec[]
}

const H = {
  role: l('기능', 'Function'),
  ops: l('운영 항목', 'Operating points'),
  aws: l('AWS 리소스', 'AWS resources'),
  measure: l('측정', 'Measures'),
  verify: l('검증', 'Verifies'),
  control: l('제어', 'Controls'),
  problem: l('문제', 'Problem'),
  target: l('전환 방향', 'Target state'),
  effect: l('효과', 'Effect'),
  settings: l('설정', 'Settings'),
  files: l('파일', 'Files'),
  review: l('검토 항목', 'Review items'),
  states: l('상태', 'States'),
  config: l('구성', 'Configuration'),
  sequence: l('운영 순서', 'Sequence'),
}

const PANELS: Record<string, Panel> = {
  // TRAIN A
  client: {
    tag: l('START-A01 · 단일 EC2', 'START-A01 · Single EC2'),
    title: l('단일 EC2 운영', 'Single-EC2 operation'),
    type: l('Train A · 시작 상태', 'Train A · Start state'),
    secs: [
      { h: H.problem, p: l('단일 EC2 운영. 장애 시 수동 SSH 복구, 배포 중 다운타임, 관측 공백.', 'Backend on a single EC2 instance. Manual SSH recovery on failure, downtime during deploys, no observability.') },
      { h: H.target, p: l('ALB Target Group 뒤 ECS Service. desired count와 health check로 단일 장애점 제거.', 'ECS Service behind an ALB target group. Desired count and health checks remove the single point of failure.') },
    ],
  },
  gateway: {
    tag: 'LSN-A02 · ALB Listener',
    title: 'ALB Listener',
    type: l('Train A · 트래픽 진입', 'Train A · Traffic ingress'),
    secs: [
      { h: H.role, p: l('HTTPS 443 진입점. 대상 그룹 상태에 따라 정상 ECS task로만 전달.', 'HTTPS 443 entry point. Forwards only to ECS tasks the target group reports healthy.') },
      { h: H.ops, li: [l('SSL/TLS 종료 지점', 'SSL/TLS termination point'), l('Target Group health check 연동', 'Target group health check'), l('배포 중 healthy target 유지', 'Healthy targets kept during deploys')] },
      { h: H.aws, chips: ['ALB', 'Listener', 'Target Group'] },
    ],
  },
  targetgroup: {
    tag: 'TG-A03 · ALB Target Group',
    title: 'ALB Target Group',
    type: l('Train A · 헬스체크 매니폴드', 'Train A · Health check manifold'),
    secs: [
      { h: H.role, p: l('ECS task 등록. health check 실패 task는 트래픽 경로에서 제외 — 복구 판정을 ALB 상태로.', 'Registers ECS tasks and drops those failing health checks from the traffic path. Recovery is decided by ALB health, not by hand.') },
      { h: H.settings, chips: ['health check path', 'deregistration delay', 'healthy threshold'] },
    ],
  },
  service: {
    tag: 'SVC-A04 · ECS Service',
    title: 'ECS Service',
    type: l('Train A · 런타임 프로세서', 'Train A · Runtime processor'),
    secs: [
      { h: H.role, p: l('컨테이너 백엔드를 desired count 2 이상으로 유지. task 교체 · 재시작 · rolling deployment는 ECS scheduler가 수행.', 'Keeps the containerized backend at desired count ≥ 2. The ECS scheduler handles task replacement, restarts and rolling deployments.') },
      { h: H.effect, li: [l('단일 EC2 장애점 제거', 'Single-EC2 failure point removed'), l('신규 task 정상화 후 이전 task drain', 'Old tasks drained after new tasks pass health'), l('서비스 상태 CloudWatch 지표화', 'Service state exposed as CloudWatch metrics')] },
      { h: H.aws, chips: ['ECS Service', 'Task Definition', 'Service Auto Recovery'] },
    ],
  },
  db: {
    tag: l('TK-A05 · 데이터 베셀', 'TK-A05 · Data vessel'),
    title: 'RDS / Data Store',
    type: l('Train A · 상태 저장소', 'Train A · State store'),
    secs: [
      { h: H.role, p: l('애플리케이션 상태를 외부 저장소에 두어 ECS task를 stateless로 교체. 런타임 이중화와 데이터 영속성 분리.', 'Application state lives in an external store so ECS tasks can be replaced statelessly. Runtime redundancy is separate from data persistence.') },
      { h: H.ops, chips: ['connection metrics', 'backup', 'migration window'] },
    ],
  },
  response: {
    tag: 'DEP-A06 · Rolling Deploy',
    title: 'ECS Rolling Deployment',
    type: l('Train A · 배포 전환', 'Train A · Deploy cutover'),
    secs: [
      { h: H.role, p: l('새 task가 Target Group health check 통과 후 기존 task drain.', 'Old tasks are drained once new tasks pass the target group health check.') },
      { h: H.settings, chips: ['minimum healthy percent', 'deployment health gate', 'rollback decision'] },
    ],
  },
  ratelimit: {
    tag: 'HC-A1 · Health Gate',
    title: 'ALB Health Check Gate',
    type: l('Train A · 배포/트래픽 밸브', 'Train A · Deploy/traffic valve'),
    secs: [
      { h: H.role, p: l('Target Group이 healthy로 판정한 task에만 트래픽 개방.', 'Opens traffic only to tasks the target group marks healthy.') },
      { h: H.settings, chips: ['health check path', 'interval', 'threshold'] },
    ],
  },
  'ft-a101': {
    tag: 'FT-A101 · ALB RequestCount',
    title: l('ALB 요청량 계측', 'ALB request count'),
    type: l('계측기 · CloudWatch Metric', 'Instrument · CloudWatch metric'),
    secs: [{ h: H.measure, p: l('ALB RequestCount · TargetResponseTime. 배포 전후 트래픽 비교.', 'ALB RequestCount and TargetResponseTime, compared before and after deploys.') }],
  },
  'ai-a102': {
    tag: 'HC-A102 · Target Health',
    title: l('Target Group Health 계측', 'Target group health'),
    type: l('계측기 · ALB Health', 'Instrument · ALB health'),
    secs: [{ h: H.measure, p: l('HealthyHostCount · UnHealthyHostCount — ECS task 트래픽 수신 가능 여부.', 'HealthyHostCount and UnHealthyHostCount: whether ECS tasks are ready for traffic.') }],
  },
  'qic-a103': {
    tag: 'SIC-A103 · ECS Count',
    title: 'ECS Desired/Running Count',
    type: l('계측기 · Service Indicator', 'Instrument · Service indicator'),
    secs: [{ h: H.measure, p: l('desired count와 running count의 차 — scheduler의 복제 수 회복 여부.', 'Desired vs. running count: whether the scheduler has restored the replica count.') }],
  },
  'lic-a104': {
    tag: 'LIC-A104 · DB Connection',
    title: 'DB Connection Level',
    type: l('계측기 · Resource Level', 'Instrument · Resource level'),
    secs: [{ h: H.measure, p: l('배포 · 스케일 전환 중 DB 커넥션 사용률.', 'DB connection usage during deploys and scaling.') }],
  },
  'qv-a105': {
    tag: 'DG-A105 · Deployment Gate',
    title: 'Deployment Health Gate',
    type: l('계측기 · 배포 판정', 'Instrument · Deploy verdict'),
    secs: [{ h: H.verify, p: l('ALB target health · ECS running count · CloudWatch alarm 모두 정상이면 rolling deployment 완료.', 'Rolling deployment is complete when ALB target health, ECS running count and CloudWatch alarms are all normal.') }],
  },

  // TRAIN B
  producer: {
    tag: 'MOD-B · Terraform Modules',
    title: 'Terraform Module Inputs',
    type: l('Train B · IaC 입력', 'Train B · IaC input'),
    secs: [
      { h: H.role, p: l('ALB · ECS · CloudWatch · Sentry 연계값을 모듈 단위로 분리. 콘솔 수동 변경 → 코드 리뷰 대상.', 'ALB, ECS, CloudWatch and Sentry settings split into modules, so console changes become reviewable code changes.') },
      { h: H.files, chips: ['alb.tf', 'ecs.tf', 'observability.tf'] },
    ],
  },
  tfplan: {
    tag: 'PLAN-B12 · Terraform Plan',
    title: 'Terraform Plan Review',
    type: l('Train B · 변경 검토', 'Train B · Change review'),
    secs: [
      { h: H.role, p: l('apply 전 생성 · 변경 · 삭제 리소스 확인.', 'Lists resources to be created, changed and destroyed before apply.') },
      { h: H.review, li: [l('ALB listener / target group 변경', 'ALB listener / target group changes'), l('ECS service desired count 변경', 'ECS service desired count changes'), l('CloudWatch alarm 추가', 'New CloudWatch alarms')] },
    ],
  },
  idempkey: {
    tag: 'LOCK-B14 · Remote State',
    title: 'Terraform Remote State Lock',
    type: l('Train B · 상태 잠금', 'Train B · State lock'),
    secs: [{ h: H.role, p: l('remote state와 lock으로 동시 apply 차단. 변경 이력은 코드와 state에 기록.', 'Remote state and locking prevent concurrent applies. Change history is kept in code and state.') }],
  },
  tfapply: {
    tag: 'APPLY-B15 · Terraform Apply',
    title: 'Terraform Apply Control Loop',
    type: l('Train B · 적용 루프', 'Train B · Apply loop'),
    secs: [
      { h: H.role, p: l('검토된 plan을 AWS 리소스에 적용. ECS service stable 수렴까지 배포 게이트 · 지표 확인.', 'Applies the reviewed plan to AWS, then watches the deploy gate and metrics until the ECS service is stable.') },
      { h: H.states, chips: ['PLAN', 'APPLY', 'STABILIZE', 'RECORDED'] },
    ],
  },
  dbcommit: {
    tag: 'TK-B17 · AWS Resource State',
    title: 'AWS Resource State',
    type: l('Train B · 적용 결과', 'Train B · Apply result'),
    secs: [
      { h: H.role, p: l('ALB · Target Group · ECS Service · CloudWatch Alarm을 코드 기준선으로 생성 · 갱신한 결과.', 'ALB, target group, ECS service and CloudWatch alarms created or updated from the code baseline.') },
      { h: H.aws, chips: ['ALB', 'ECS', 'CloudWatch'] },
    ],
  },
  dlq: {
    tag: 'DRIFT-B19 · Drift Review',
    title: 'Drift Review Queue',
    type: l('Train B · 수동 변경 격리', 'Train B · Manual change hold'),
    secs: [{ h: H.role, p: l('콘솔 수동 변경 · 예상 밖 리소스 차이를 drift로 격리. 덮어쓰지 않고 plan 재검토.', 'Console changes and unexpected resource differences are held as drift and sent back to plan review instead of being overwritten.') }],
  },
  'ti-b11': {
    tag: 'VC-B11 · Module Version',
    title: 'Terraform Module Version Check',
    type: l('계측기 · Version Control', 'Instrument · Version control'),
    secs: [{ h: H.verify, p: l('모듈 버전 · 변경 파일 확인. 재현 가능한 배포 단위.', 'Module version and changed files, pinned as a reproducible deploy unit.') }],
  },
  'pi-b12': {
    tag: 'PD-B12 · Plan Diff',
    title: 'Terraform Plan Diff Gauge',
    type: l('계측기 · 변경 압력', 'Instrument · Change pressure'),
    secs: [{ h: H.measure, p: l('생성 · 변경 · 삭제 리소스 수와 영향 범위.', 'Count of created, changed and destroyed resources, and their blast radius.') }],
  },
  'qt-b13': {
    tag: 'SL-B13 · State Lock',
    title: 'Remote State Lock Indicator',
    type: l('계측기 · 상태 잠금', 'Instrument · State lock'),
    secs: [{ h: H.verify, p: l('apply 전 state lock 확보 여부.', 'State lock held before apply.') }],
  },
  'lic-b16': {
    tag: 'SIC-B16 · Apply State',
    title: 'Terraform Apply State Indicator',
    type: l('계측기 · 적용 상태', 'Instrument · Apply state'),
    secs: [{ h: H.control, chips: ['PLAN', 'APPLY', 'STABILIZE', 'RECORDED'] }],
  },
  'cw-b18': {
    tag: 'CW-B18 · CloudWatch',
    title: 'CloudWatch Alarm Attachment',
    type: l('계측기 · AWS 관측', 'Instrument · AWS monitoring'),
    secs: [{ h: H.measure, p: l('Terraform으로 만든 ECS/ALB 리소스에 CloudWatch metric · alarm 연결.', 'CloudWatch metrics and alarms attached to the Terraform-managed ECS/ALB resources.') }],
  },

  // TRAIN C
  obsources: {
    tag: l('GHOST-C20 · 미설치', 'GHOST-C20 · Not installed'),
    title: l('관측 · 복구 도구 미설치', 'No observability or recovery tooling'),
    type: 'Train C · Before State',
    secs: [{ h: H.problem, li: [l('단일 EC2 장애 시 수동 복구', 'Manual recovery when the single EC2 fails'), l('배포 중 다운타임', 'Downtime during deploys'), l('비용 가시성 없음', 'No cost visibility'), l('에러 추적 없음', 'No error tracking')] }],
  },
  aggregator: {
    tag: 'CW-C21 · CloudWatch',
    title: 'CloudWatch Metrics / Logs / Alarms',
    type: l('Train C · AWS 관측 코어', 'Train C · AWS monitoring core'),
    secs: [
      { h: H.role, p: l('ALB · ECS의 metric · log · alarm 수집.', 'Collects ALB and ECS metrics, logs and alarms.') },
      { h: H.config, li: [l('ALB TargetResponseTime / HealthyHostCount', 'ALB TargetResponseTime / HealthyHostCount'), l('ECS CPU/Memory/RunningTaskCount', 'ECS CPU/Memory/RunningTaskCount'), l('log retention · alarm action', 'Log retention and alarm actions')] },
      { h: H.aws, chips: ['CloudWatch Metrics', 'Log Group', 'Alarm'] },
    ],
  },
  tsdb: {
    tag: 'LG-C22 · Log Group',
    title: 'CloudWatch Log Group / Retention',
    type: l('Train C · 로그/비용', 'Train C · Logs / cost'),
    secs: [
      { h: H.role, p: l('로그 보존 기간을 코드로 관리. 장기 보존 신호와 단기 운영 로그 분리.', 'Log retention managed in code. Long-retention signals are kept apart from short-lived operational logs.') },
      { h: H.settings, chips: ['retention', 'log group'] },
    ],
  },
  dashboard: {
    tag: 'SENTRY-C23 · Error Trace',
    title: 'Sentry Error Tracking',
    type: l('Train C · 에러 추적', 'Train C · Error tracking'),
    secs: [{ h: H.role, p: l('런타임 예외를 Sentry issue · trace로 묶음. CloudWatch는 인프라 신호, Sentry는 애플리케이션 예외.', 'Groups runtime exceptions into Sentry issues and traces. CloudWatch covers infrastructure signals; Sentry covers application exceptions.') }],
  },
  humangate: {
    tag: 'RUN-C24 · Alarm + Runbook',
    title: 'Alarm / Runbook / Rollback',
    type: l('Train C · 복구 절차', 'Train C · Recovery procedure'),
    secs: [
      { h: H.sequence, li: [l('alarm: 임계치 감지', 'alarm: threshold breach'), l('triage: 영향 범위 확인', 'triage: assess impact'), l('runbook/rollback: 복구 절차 실행', 'runbook/rollback: run the recovery procedure'), l('verify: ALB/ECS/CloudWatch 상태 확인', 'verify: check ALB/ECS/CloudWatch state')] },
    ],
  },
  'fc-c21': {
    tag: 'FC-C21 · Signal Flow',
    title: 'CloudWatch Signal Flow Control',
    type: l('계측기 · 플로우 컨트롤', 'Instrument · Flow control'),
    secs: [{ h: H.control, p: l('ALB/ECS metric · log의 CloudWatch 유입 경로.', 'Path of ALB/ECS metrics and logs into CloudWatch.') }],
  },
  'li-c22': {
    tag: 'LI-C22 · Retention Level',
    title: 'Log Retention / Cost Indicator',
    type: l('계측기 · 비용 가시성', 'Instrument · Cost visibility'),
    secs: [{ h: H.measure, p: l('CloudWatch log retention 설정값.', 'CloudWatch log retention setting.') }],
  },
}

export const COPY = {
  title: l('시스템 토폴로지 P&ID', 'System topology P&ID'),
  startState: l('단일 EC2', 'Single EC2'),
  ec2: l('단일 EC2', 'SINGLE EC2'),
  manualRecovery: l('수동 복구', 'Manual recovery'),
  planNote: l('diff 검토 · blast radius', 'diff review · blast radius'),
  applyLoop: l('TERRAFORM APPLY 제어 루프 · SP=SERVICE STABLE', 'TERRAFORM APPLY CONTROL LOOP · SP=SERVICE STABLE'),
  drift: [l('수동 변경 격리', 'manual change hold'), l('plan 재검토', 're-plan')],
  ghosts: [l('에러 추적 없음', 'No error tracking'), l('비용 가시성 없음', 'No cost visibility'), l('수동 복구', 'Manual recovery')],
  interlock: {
    ratio: l('healthy target 비율', 'healthy target ratio'),
    click: l('클릭 = 검증', 'click = verify'),
    permissive: l('허가 조건: ALB health check 통과', 'Permissive: ALB health check passed'),
  },
  legend: [
    l('프로세스 데이터 흐름', 'Process data flow'),
    l('신호/계측 링크', 'Signal / instrument link'),
    l('소프트웨어 링크', 'Software link'),
    l('현장 계측기(field)', 'Field instrument'),
    l('패널/SW 계측기', 'Panel / software instrument'),
    l('ECS 서비스/프로세서', 'ECS service / processor'),
    l('헬스체크/배포 게이트', 'Health check / deploy gate'),
    l('데이터스토어/베셀', 'Data store / vessel'),
    l('미설치(이전 상태)', 'Not installed (prior state)'),
  ],
  tb: {
    titleK: l('도면명 / TITLE', 'TITLE'),
    titleV: l('ECS · Terraform 관제 토폴로지', 'ECS · Terraform monitoring topology'),
    dateK: l('날짜 / DATE', 'DATE'),
    designedK: l('설계 / DESIGNED', 'DESIGNED'),
  },
  panels: PANELS,
}
