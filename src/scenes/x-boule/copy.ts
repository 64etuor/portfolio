// x-boule — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 관제실이 실제로 찍는 것만 — 단계 · 에이전트 이름 · 봉투/ticker/latch 상태 · 승인/정지 · 감사 수.
// 단계 · 에이전트 · 이벤트 이름은 기계 출력이라 두 언어 모두 영어 그대로.

import { l } from '../_host/copy'

export const COPY = {
  aria: l('Boule · 에이전트 거버넌스', 'Boule · agent governance'),
  title: l('Boule · 에이전트 관제', 'Boule · Agent control room'),

  status: {
    envelope: l('권한 봉투', 'envelope'),
    ticker: l('ticker', 'ticker'),
    latch: l('latch', 'latch'),
  },
  envState: { closed: l('닫힘 · fail-closed', 'closed · fail-closed'), open: l('1회 개방', 'open · once') },
  tickerState: { on: l('heartbeat', 'heartbeat'), off: l('정지 · 봉투 유지', 'stopped · envelope holds') },
  latchState: { armed: l('armed', 'armed'), pinned: l('PINNED · 검토 대기', 'PINNED · needs review'), released: l('승인 · 재봉인', 'approved · resealing') },

  // STAGE_X 와 같은 순서
  stages: [l('SPEC', 'SPEC'), l('PLAN', 'PLAN'), l('TASK', 'TASK'), l('SESSION', 'SESSION'), l('HANDOFF', 'HANDOFF')],
  gate: l('readiness §0→§1', 'readiness §0→§1'),
  // AGENTS 와 같은 순서
  agents: [l('researcher', 'researcher'), l('planner', 'planner'), l('executor', 'executor'), l('codex-runner', 'codex-runner'), l('verifier', 'verifier')],

  human: l('사람 승인', 'human gate'),
  approveHint: l('클릭 · 1회 승인', 'click · approve once'),
  ledger: l('감사 로그 · append-only', 'audit log · append-only'),
  blocked: l('external.write · 차단', 'external.write · BLOCKED'),
  allowed: l('external.write · 1회 허용', 'external.write · allowed once'),

  hero: { label: l('무승인 외부 쓰기', 'unapproved external writes'), unit: l('건', '') },
  tally: { blocked: l('차단', 'blocked'), approved: l('승인', 'approved'), audit: l('감사', 'audit') },
  bounds: l('timeout · cost cap · kill', 'timeout · cost cap · kill'),

  kill: { idle: l('⏻ kill', '⏻ kill'), resume: l('⏻ 재가동', '⏻ resume') },
}
