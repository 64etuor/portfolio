// x-decision-os — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 결정 도구가 실제로 찍는 것만 — 단계 이름 · 규칙 · 판정 · 원장 줄 · 지표. 설명문 · 표어는 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  aria: l('Decision OS · 게이트 → 스코어 → 상한 → 원장', 'Decision OS · gate → score → cap → ledger'),
  title: l('Decision OS · 결정 파이프라인', 'Decision OS · decision pipeline'),
  stages: {
    gate: l('GATE · deps 전부 decided', 'GATE · all deps decided'),
    score: l('SCORE · 5축 가중합 ± Boost/Drag', 'SCORE · 5-axis sum ± Boost/Drag'),
    cap: l('CAP 70 · 비가역 ≥ 82', 'CAP 70 · irr ≥ 82'),
    cut: l('상위 3 → 원장', 'top 3 → ledger'),
    ledger: l('LEDGER · append-only', 'LEDGER · append-only'),
  },
  // CANDIDATES 와 같은 순서
  titles: [
    l('백로그 Jira → Notion DB 이전', 'Move backlog from Jira to Notion DB'),
    l('PRD 템플릿 고정', 'Freeze the PRD template'),
    l('OKR 체크인 격주', 'Biweekly OKR check-in'),
    l('Runbook 2인 승인', 'Two-person runbook approval'),
    l('GitHub PR ↔ 백로그 자동 연결', 'Auto-link GitHub PRs to backlog'),
    l('보류 항목 재방문 트리거', 'Revisit trigger for deferred items'),
    l('사람 편집 우선 동기화', 'Human-edit-first sync'),
    l('Drive 문서 SSOT 편입', 'Bring Drive docs into the SSOT'),
    l('가치 변위 필드 필수화', 'Require value-displacement field'),
    l('결정 요약 초안 자동 생성', 'Auto-draft decision summaries'),
  ],
  type: { type1: l('TYPE-1 비가역', 'TYPE-1 irreversible'), type2: l('TYPE-2 가역', 'TYPE-2 reversible') },
  card: {
    gate: l('게이트', 'gate'),
    score: l('스코어', 'score'),
    mod: l('보정', 'adjust'),
    cap: l('상한', 'cap'),
    rank: l('순위', 'rank'),
    result: l('결과', 'result'),
    pass: l('PASS', 'PASS'),
    block: l('BLOCK · 미충족', 'BLOCK · unmet'),
    boost: l('Boost', 'Boost'),
    drag: l('Drag', 'Drag'),
    none: l('—', '—'),
    tie: l('동점 → 위상순서', 'tie → topo order'),
    committed: l('원장 기록', 'appended to ledger'),
    queued: l('컷 아래 · 다음 사이클', 'below cut · next cycle'),
    blocked: l('차단 · 후보 유지', 'blocked · stays proposed'),
    node: l('노드', 'node'),
    state: l('상태', 'state'),
    hash: l('hash', 'hash'),
    prev: l('prev', 'prev'),
  },
  ledgerState: { proposed: l('proposed', 'proposed'), decided: l('decided', 'decided'), superseded: l('superseded', 'superseded') },
  metrics: {
    candidates: l('후보', 'candidates'),
    blocked: l('차단', 'blocked'),
    capped: l('상한', 'capped'),
    committed: l('원장 +', 'ledger +'),
  },
  hashLabel: l('det_hash', 'det_hash'),
  replay: l('재실행', 'replay'),
  hint: l('토큰 · 블록 클릭', 'click a token or block'),
}
