// agent-governance — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 관제실 화면에 실제로 찍히는 것만 — 패널 이름 · 상태 · 권한 행 · 승인 요청 · 정지 조건.
// 이벤트 · 도구 · 감사 · changelog 로그는 기계 출력이라 영어 그대로 data.ts 에 둔다.

import { l } from '../_host/copy'

export const COPY = {
  pipe: {
    killHint: l('하트비트만 정지 · 권한 봉투 유지', 'Stops heartbeat only · envelope stays closed'),
    killed: l('⏻ ticker 정지 · 권한 봉투 닫힘 유지', '⏻ Ticker stopped · envelope still closed'),
    resumed: l('ticker 재가동 · 권한 봉투 닫힘', 'Ticker resumed · envelope closed'),
  },
  latchPinned: l('PINNED · 검토 대기', 'PINNED · needs review'),

  layers: {
    raw: l('미가공 노트 · 대화', 'Unprocessed notes · chats'),
    schema: l('스키마 강제 레코드', 'Schema-enforced records'),
  },
  traceIdle: l('query · multi-hop trace 대기 중…', 'query · awaiting multi-hop trace…'),

  acp: {
    title: l('권한 승인 요청', 'Permission request'),
    request: l('codex-runner 외부 쓰기 요청 —', 'codex-runner requests an external write —'),
    scope: l('autonomy 봉투 밖 · 승인 전까지 보류', 'Outside the autonomy envelope · held until approved'),
    approved: l('승인됨 —', 'Approved —'),
    approvedNote: l('1회 실행 허용 · 실행 후 봉투 재봉인', 'One run allowed · envelope recloses after'),
    denied: l('거부됨 · 외부 쓰기 차단 유지 · 봉투 fail-closed', 'Denied · external write stays blocked · envelope fail-closed'),
  },

  envelope: {
    head: l('권한 봉투', 'Permission envelope'),
    read: l('read · 코드 · 이벤트', 'read · code · events'),
    plan: l('plan · 제안', 'plan · proposals'),
    write: l('external write · push · 배포', 'external write · push · deploy'),
    prio: l('priority 변경', 'priority change'),
    auto: l('자율', 'autonomous'),
    gated: l('사람 승인', 'human gate'),
    opened: l('개방 (1회 승인)', 'open (approved once)'),
  },

  // 정지 조건 — 이름 · 감시 수단
  guards: [
    { name: l('Schema 비대화', 'Schema bloat'), stop: l('차단 · changelog net-zero 레저', 'Stop · changelog net-zero ledger') },
    { name: l('사문화 드리프트', 'Dead-letter drift'), stop: l('관측 · read_log · dead_notes', 'Watch · read_log · dead_notes') },
    { name: l('행동적 부패', 'Behavioral rot'), stop: l('검출 · Instruction Review Protocol · read-side 텔레메트리 · 처분 수동', 'Detect · Instruction Review Protocol · read-side telemetry · manual disposition') },
  ],

  vault: {
    constNote: l('볼트 쓰기 규칙 SSOT · 충돌 시 우선 · 권한 · 중단조건 · 사람 게이트 선언', 'Vault-write rule SSOT · wins on conflict · declares permissions, stop conditions, human gates'),
    everyTurn: l('편집 턴마다 실행', 'Runs every edit turn'),
    cronFoot: l('run_due_maintenance.py · CADENCE_DAYS+state · 의존성 순 · 매주 월 06:00', 'run_due_maintenance.py · CADENCE_DAYS+state · dependency order · Mon 06:00 weekly'),
    sigNote: l('graph_health = god-notes · hub-overload · echo-chambers · knowledge_gap = 끊긴 wikilink 순위', 'graph_health = god-notes · hub-overload · echo-chambers · knowledge_gap = broken wikilinks ranked'),
    auditNote: l('→ 000_System/audits/instruction-review.md · [llm] 제안 · [auto] 감지 · 처분 수동', '→ 000_System/audits/instruction-review.md · [llm] proposed · [auto] detected · manual disposition'),
  },

  footer: {
    autonomy: l('autonomy 기본값', 'autonomy default'),
    lint: l('vault-lint 게이트', 'vault-lint gate'),
    log: l('이벤트 · 감사 로그', 'events · audit log'),
  },
}
