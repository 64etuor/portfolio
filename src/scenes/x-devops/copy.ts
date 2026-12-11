// x-devops — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 운영 도구에 실제로 찍히는 라벨만. 도구 출력(terraform · ECS 상태 · 단계 이름)은 실제 도구처럼 두 언어 모두 영어로 둔다.
// 자원 이름은 일반 이름(api · ecs_service)만 — 호스트 · ARN · 계정 · 리포 경로 · 네트워크 구성은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  title: l('인프라 · DevOps', 'Infrastructure · DevOps'),
  aria: l(
    '커밋 하나가 CI, terraform plan, ECS 롤링 배포로 흘러가는 동안 요청 성공률은 100%에 머문다',
    'One commit flows through CI, terraform plan and an ECS rolling deploy while request success holds at 100%',
  ),
  meta: {
    runtime: 'ECS Fargate · Multi-AZ',
    iac: 'Terraform',
    stack: 'FastAPI · SQLAlchemy · Alembic · RDS MySQL',
    before: l('이전 단일 EC2 · 수동 복구', 'Was single EC2 · manual recovery'),
  },
  env: 'prod',
  deploy: l('재배포', 'Redeploy'),
  kill: l('장애 주입', 'Kill a task'),
  killTitle: l('태스크 하나 강제 종료', 'Force-stop one task'),

  pipeline: {
    title: 'CI/CD',
    branch: 'main',
    status: { q: l('대기', 'Queued'), run: l('실행 중', 'Running'), ok: l('성공', 'Passed') },
  },
  stages: ['lint', 'test', 'migration check', 'docker build', 'push image', 'terraform plan', 'deploy'],
  details: ['ruff · mypy', 'pytest · {n} passed', 'alembic · in sync', 'image 148 MB', 'api:{sha}', '+1 ~1 -0'],
  deployDetail: { q: 'rolling', run: '{n}/{d} new healthy', ok: 'steady state' },

  tf: {
    lines: [
      ['cmd', '$ terraform plan -out=tfplan'],
      ['cmt', '# module.ecs_service.aws_ecs_task_definition.api will be created'],
      ['add', '+ resource "aws_ecs_task_definition" "api" {'],
      ['add', '    + container_definitions = jsonencode([{ image = "api:{sha}" … }])'],
      ['cmt', '# module.ecs_service.aws_ecs_service.api will be updated in-place'],
      ['chg', '~ resource "aws_ecs_service" "api" {'],
      ['chg', '    ~ task_definition = "api:{prev}" -> (known after apply)'],
      ['sum', 'Plan: 1 to add, 1 to change, 0 to destroy.'],
    ] as [string, string][],
    apply: 'Apply complete! Resources: 1 added, 1 changed, 0 destroyed.',
  },

  ecs: {
    svc: 'service api',
    strategy: l('롤링 · 최소 100% · 최대 200%', 'Rolling · min 100% · max 200%'),
    azs: ['az-a', 'az-b'],
    desired: 'desired 2',
    state: { progress: 'IN_PROGRESS', done: 'COMPLETED' },
    st: { prov: 'PROVISIONING', pend: 'PENDING', run: 'RUNNING', up: 'HEALTHY', drain: 'DRAINING', killed: 'STOPPED · 137', gone: 'STOPPED' },
  },

  req: {
    title: l('요청 성공률', 'Request success'),
    failed: l('실패 요청', 'Failed requests'),
    served: l('배포 중 처리', 'Served during deploy'),
    traffic: l('트래픽', 'Traffic'),
  },

  obs: {
    err: l('에러율', 'Error rate'),
    p95: l('p95 지연', 'p95 latency'),
    deploys: l('배포 · 30일', 'Deploys · 30d'),
    cost: l('월 비용', 'Monthly cost'),
    sentry: 'Sentry',
    cw: 'CloudWatch',
    budgets: 'AWS Budgets',
    alarm: l('알람', 'Alarm'),
    slo: 'SLO',
    downtime: l('다운타임 0s', 'Downtime 0s'),
    forecast: l('월말 예측', 'Forecast'),
    budget: l('예산', 'Budget'),
  },

  commits: [
    'feat(api): cursor pagination for list endpoints',
    'fix(worker): retry on upstream 429',
    'perf(db): composite index for daily report query',
    'chore(deps): bump fastapi to 0.115',
    'fix(auth): rotate refresh token on reuse',
    'feat(api): idempotency key on POST /orders',
  ],
}
