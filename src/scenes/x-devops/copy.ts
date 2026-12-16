// x-devops — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 도구 출력(terraform · ECS 상태 · 자원 주소 · 커밋)은 실제 도구처럼 두 언어 모두 영어로 둔다.
// 자원 이름은 일반 이름만 — 호스트 · ARN · 계정 · 리포 경로 · 실제 네트워크 구성은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  title: l('배포 자동화 · 롤링 배포와 복구', 'Automated deployment and recovery'),
  aria: l(
    '작은 팀의 프로덕션 플랫폼 디오라마 — terraform 이 자원을 세우고, 롤링 배포 · AZ 장애와 DB 페일오버 · 결함 빌드의 자동 롤백을 사람 손 없이 견딘다',
    'A diorama of a small team’s production platform — terraform builds it, then it rides out a rolling deploy, an AZ outage with a database failover, and a bad build rolled back automatically, with no human in the loop',
  ),
  meta: 'Terraform · ECS Fargate · ALB · RDS MySQL Multi-AZ · CloudWatch',
  env: 'prod',

  acts: [l('IaC 적용', 'IaC apply'), l('롤링 배포', 'Rolling deploy'), l('AZ 장애', 'AZ outage'), l('결함 배포', 'Bad deploy')],
  btn: {
    deploy: l('재배포', 'Redeploy'),
    bad: l('결함 배포', 'Bad build'),
    fail: l('장애 주입', 'Fail an AZ'),
  },
  btnTitle: {
    deploy: l('커밋 하나를 CI 에서 롤링 배포까지', 'Ship one commit through CI and a rolling deploy'),
    bad: l('헬스체크를 통과하지 못하는 빌드를 배포', 'Ship a build that fails its health checks'),
    fail: l('DB primary 가 있는 AZ 를 끊는다', 'Cut off the AZ that holds the DB primary'),
  },

  labels: {
    region: 'region',
    vpc: 'vpc',
    azs: ['az-a', 'az-b'],
    tiers: ['public', 'private · app', 'private · data'],
    alb: 'ALB',
    nat: 'NAT ×1',
    natDown: l('egress 끊김 · 이미지 경로 아님', 'egress down · not on image path'),
    vpce: 'vpce · ecr · s3 · logs',
    registry: 'registry',
    ci: ['lint', 'test', 'build', 'push', 'migrate'],
    migrate: l('일회성 태스크', 'one-off task'),
    alarms: ['alarm · 5xx', 'alarm · p95'],
    legacy: 'EC2 ×1 · legacy',
  },
  db: {
    primary: 'primary',
    standby: 'standby',
    down: l('응답 없음', 'unreachable'),
    promote: l('승격 중', 'promoting'),
    rebuild: l('재구성', 'rebuilding'),
    sync: 'sync',
  },
  st: { prov: 'PROVISIONING', pend: 'PENDING', run: 'RUNNING', up: 'HEALTHY', drain: 'DRAINING', fail: 'UNHEALTHY', gone: 'STOPPED', sick: 'IMPAIRED' },

  tf: {
    lines: [
      'aws_subnet.app[a, b]',
      'aws_db_instance.main · multi_az = true',
      'aws_nat_gateway.egress',
      'aws_vpc_endpoint.ecr[api, dkr] · s3 · logs',
      'aws_lb.api · target_group · listener',
      'aws_ecs_task_definition.api · aws_ecs_service.api',
      'aws_cloudwatch_metric_alarm.api[5xx, p95]',
      'aws_instance.api_legacy',
    ],
  },

  beats: {
    apply: [
      '$ terraform apply tfplan',
      'Apply complete! Resources: {a} added, {c} changed, 0 destroyed.',
      l('대상 4개 정상 · DNS 를 ALB 로 전환', '4 targets healthy · DNS cut over to the ALB'),
      l('전환 확인 → 다음 apply 로 옛 EC2 제거', 'Cutover verified → next apply: legacy EC2 destroyed'),
    ],
    deploy: [
      '{sha} {msg}',
      l('CI 통과 · 테스트 {tests} · :{rev} 푸시 · migrate 완료', 'CI green · {tests} tests · :{rev} pushed · migrated'),
      l('새 태스크 4/4 정상 · ALB 가 트래픽을 옮김', 'New tasks 4/4 healthy · ALB shifts traffic'),
      l('옛 태스크 드레이닝 후 종료 · 실패 요청 0', 'Old tasks drained and stopped · 0 failed requests'),
    ],
    incident: [
      l('{az} 장애 — 태스크 · DB primary 응답 없음', '{az} impaired — tasks and DB primary unreachable'),
      l('대상 제외 · {other} 로만 · 대체 태스크는 VPC 엔드포인트로', 'Targets out · {other} only · replacements pull via VPC endpoints'),
      l('RDS 페일오버 — {other} standby 승격 · 앱 재연결', 'RDS failover — {other} standby promoted · app reconnects'),
      l('5xx 정상 · 알람 해제 · 고객 영향 {mttr} · 예산 −{burn}%p', '5xx normal · alarm OK · customer impact {mttr} · budget −{burn}pp'),
      l('{az} 복구 · AZ 재분산 · 새 standby 동기화', '{az} back · rebalanced across AZs · new standby in sync'),
    ],
    bad: [
      '{sha} {msg}',
      l('CI 통과 · :{rev} 푸시 · migrate 는 expand 만 — 롤백 안전', 'CI green · :{rev} pushed · migration is expand-only — rollback-safe'),
      l('새 태스크 헬스체크 실패 {n}/{max}', 'New tasks failing health checks {n}/{max}'),
      l('회로 차단기 → ROLLBACK_IN_PROGRESS', 'Circuit breaker → ROLLBACK_IN_PROGRESS'),
      l(':{prev} 로 롤백 완료 · 트래픽 그대로 · 실패 요청 0', 'Rolled back to :{prev} · traffic never moved · 0 failed'),
    ],
  },

  metrics: {
    p95: l('p95 지연', 'p95 latency'),
    err: l('5xx · 1분', '5xx · 1 min'),
    budget: l('오류 예산 · 30일', 'Error budget · 30d'),
    budgetLeft: l('남음', 'left'),
    cost: l('Fargate · 시간당', 'Fargate · hourly'),
    /** 과금 중인 태스크 수 × 크기 */
    tasks: '{n} × 2 vCPU · 4 GB',
    ok: 'OK',
    alarm: 'ALARM',
  },

  commits: {
    good: [
      'feat(api): cursor pagination for list endpoints',
      'perf(db): composite index for daily report',
      'fix(worker): retry on upstream 429',
      'feat(api): idempotency key on POST /orders',
    ],
    bad: ['refactor(config): read pool size from env', 'chore(deps): bump orm driver'],
  },
}
