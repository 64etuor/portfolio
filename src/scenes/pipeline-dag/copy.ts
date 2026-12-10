// pipeline-dag — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 운영 도구(DAG 뷰어)에 실제로 찍히는 것만 — 노드 이름 · 대상 DB · 파라미터 · 지표 정의 · 실행 로그.
// 설명 문단 · 기능 태그 · 성과 문구는 두지 않는다.

import { l, type L } from '../_host/copy'

type Text = L | string

interface NodeCopy {
  name: Text
  /** 카드 본문 한 줄 (메트릭 카드는 쓰지 않는다) */
  sub?: L
  /** 메트릭 카드 큰 숫자 아래 라벨 */
  lbl?: Text
  /** 상세 패널 params */
  kv: [Text, Text][]
}

const def = l('정의', 'definition')

export const COPY = {
  banner: l('SSOT: Notion · GitHub · Drive · 운영 중', 'SSOT: Notion · GitHub · Drive · live'),
  hint: l('드래그 이동 · 휠 줌 · 노드 클릭 상세', 'Drag to pan · scroll to zoom · click a node for details'),

  // data.ts NODES 의 id 로 찾는다
  nodes: {
    src_meeting: {
      name: 'Meeting',
      sub: l('회의록 DB · 스탠드업 · 스프린트 플래닝', 'Meeting notes DB · stand-up · sprint planning'),
      kv: [['source type', 'meeting notes'], [l('포맷', 'format'), l('Notion DB · 구조화 템플릿', 'Notion DB · structured template')], ['freshness', 'per session']],
    },
    src_github: {
      name: 'GitHub',
      sub: l('PR · 커밋 · 이슈 (webhook)', 'PRs · commits · issues (webhook)'),
      kv: [['source type', 'code SSOT'], [l('트리거', 'trigger'), 'PR merge · issue close'], [l('연동', 'linked'), 'Runbook · PRD · Backlog']],
    },
    dec_ledger: {
      name: 'Decision Ledger',
      sub: l('Notion Decision DB · 맥락 · 근거 · 책임자', 'Notion Decision DB · context · rationale · owner'),
      kv: [[l('저장소', 'store'), 'Notion Decision DB'], [l('필드', 'fields'), l('날짜 / 맥락 / 책임자 / 리뷰 기한', 'date / context / owner / review date')], [l('연동', 'linked'), 'Action Items · OKR']],
    },
    dec_values: {
      name: 'Core Values',
      sub: l('Notion 페이지 · 분기 리뷰', 'Notion page · quarterly review'),
      kv: [[l('형태', 'form'), l('Notion 단일 페이지 (SSOT)', 'Single Notion page (SSOT)')], [l('갱신', 'updates'), l('분기 리뷰 후 업데이트', 'After quarterly review')]],
    },
    dec_actions: {
      name: 'Action Items',
      sub: l('담당자 · 기한 · 우선순위 · 상태', 'Owner · due · priority · status'),
      kv: [[l('필드', 'fields'), l('담당자 / 기한 / 우선순위 / 상태', 'owner / due / priority / status')], [l('자동화', 'automation'), l('미완료 → 다음 회의 아젠다', 'Open → next meeting agenda')], [l('연동', 'linked'), l('OKR 진척 업데이트', 'OKR progress update')]],
    },
    ai_layer: {
      name: 'AI Reconciliation Layer',
      sub: l('회의록→결정 · PR→PRD · 개발 뉴스 요약', 'Notes→decisions · PR→PRD · dev-news digest'),
      kv: [[l('파이프라인 1', 'pipeline 1'), l('회의록 → 결정 후보 추출', 'Meeting notes → decision candidates')], [l('파이프라인 2', 'pipeline 2'), l('PR → PRD 변경로그 갱신', 'PR → PRD changelog')], [l('파이프라인 3', 'pipeline 3'), l('GitHub → 개발 뉴스 요약', 'GitHub → dev-news digest')]],
    },
    exec_okr: {
      name: 'OKR / KPI',
      sub: l('분기 OKR · 월별 KPI 체크인', 'Quarterly OKR · monthly KPI check-in'),
      kv: [[l('사이클', 'cycle'), l('분기 OKR · 월별 KPI 체크인', 'Quarterly OKR · monthly KPI check-in')], [l('Notion 뷰', 'Notion views'), l('체크인 필요 · 달성 · 위험', 'Needs check-in · achieved · at risk')], [l('자동화', 'automation'), l('액션 완료 → KR 진척 업데이트', 'Action done → KR progress')]],
    },
    exec_backlog: {
      name: 'Backlog / Epic',
      sub: l('에픽 · GitHub 이슈 동기화', 'Epics · GitHub issue sync'),
      kv: [[l('구조', 'structure'), 'OKR → Epic → Story → Task'], [l('동기화', 'sync'), l('GitHub 이슈 양방향 sync', 'Two-way GitHub issue sync')], [l('우선순위', 'priority'), l('MoSCoW · 분기 OKR 정렬', 'MoSCoW · aligned to quarterly OKR')]],
    },
    exec_prd: {
      name: 'PRD',
      sub: l('제품 요구사항 · 변경로그', 'Product requirements · changelog'),
      kv: [[l('갱신', 'updates'), l('PR 머지 시 변경로그 추가 (AI)', 'Changelog entry on PR merge (AI)')], [l('승인 게이트', 'approval gate'), l('PRD approved → Runbook 실행', 'PRD approved → Runbook runs')], [l('연동', 'linked'), 'Backlog · AI Layer · Runbook']],
    },
    exec_runbook: {
      name: 'Runbook',
      sub: l('배포 · 온보딩 · 장애 대응 SOP', 'Deploy · onboarding · incident SOP'),
      kv: [[l('포함', 'includes'), l('배포 체크리스트 · 온보딩 · 장애 플레이북', 'Deploy checklist · onboarding · incident playbook')], [l('자동화', 'automation'), l('GitHub Actions → 실행 로그', 'GitHub Actions → run log')], [l('전제', 'requires'), 'PRD approved']],
    },
    gov_dash: {
      name: l('SSOT 거버넌스', 'SSOT governance'),
      lbl: 'Notion · GitHub · Drive',
      kv: [['Notion', l('문서 · 결정 · 프로세스 정본', 'Docs · decisions · processes')], ['GitHub', l('코드 · 이슈 정본', 'Code · issues')], ['Drive', l('민감 문서 정본', 'Sensitive docs')]],
    },
    gov_opdash: {
      name: 'Operating Dashboard',
      lbl: 'Operating Dashboard',
      kv: [[l('갱신', 'updates'), l('realtime (Notion 자동 집계)', 'realtime (Notion rollup)')], [l('포함', 'includes'), l('OKR · 액션 · AI 상태', 'OKR · actions · AI status')], [l('접근', 'access'), l('전 팀원 공개', 'Whole team')]],
    },
    m1: {
      name: l('결정 추적률', 'Decision coverage'),
      lbl: l('결정 추적률', 'Decision coverage'),
      kv: [['source', 'dec.coverage'], ['type', 'coverage %'], [def, l('회의 결정 중 Ledger 기록 비율', 'Meeting decisions logged in the Ledger')]],
    },
    m2: {
      name: l('결정→액션 지연', 'Decision→action lag'),
      lbl: l('결정→액션 지연', 'Decision→action lag'),
      kv: [['source', 'dec.lag'], ['type', 'time-to-action'], [def, l('Ledger 기록 → Action Item 생성', 'Ledger entry → Action Item created')]],
    },
    m3: {
      name: l('OKR 사이클', 'OKR cycle'),
      lbl: l('OKR 사이클', 'OKR cycle'),
      kv: [['source', 'okr.cycle'], ['type', 'quarterly cadence'], [def, l('분기 시작 전 다음 분기 OKR 확정', 'Next-quarter OKRs set before it starts')]],
    },
    m4: {
      name: l('SSOT 출처', 'SSOT sources'),
      lbl: l('SSOT 출처 수', 'SSOT sources'),
      kv: [['source', 'ssot.count'], ['type', 'source count'], [def, 'Notion · GitHub · Google Drive']],
    },
    m5: {
      name: l('정보 유실', 'Information loss'),
      lbl: l('정보 유실 건수', 'Lost items'),
      kv: [['source', 'info.loss'], ['type', 'zero loss'], [def, l('유실된 결정 · 액션 건수', 'Lost decisions and actions')]],
    },
    m6: {
      name: l('AI 파이프라인', 'AI pipelines'),
      lbl: l('AI 파이프라인', 'AI pipelines'),
      kv: [['source', 'ai.pipelines'], ['type', 'automation'], [def, l('회의록 추출 · PR 갱신 · 개발 뉴스 요약', 'Notes extraction · PR updates · dev news')]],
    },
    sink_retro: {
      name: 'Retrospective',
      sub: l('스프린트 회고 · 개선 액션', 'Sprint retro · improvement actions'),
      kv: [[l('산출물', 'output'), l('스프린트 회고록 · 개선 액션', 'Sprint retro · improvement actions')], [l('피드백', 'feedback'), l('개선사항 → 다음 Meeting 인풋', 'Improvements → next Meeting input')], [l('주기', 'cadence'), l('스프린트 종료 · 분기 말', 'End of sprint · end of quarter')]],
    },
  } as Record<string, NodeCopy>,

  // AI 노드 안 실행 로그 — cls · pipe 는 글자가 아니라 표시 값
  log: [
    { cls: 'ok', pipe: '[meeting→dec]', msgs: [
      l('결정 후보 추출: "Q3 디자인 시스템 통합" — 신뢰도 0.91', 'Decision candidate: "Unify Q3 design system" — confidence 0.91'),
      l('결정 후보 추출: "온보딩 Runbook 분기 갱신" — 신뢰도 0.87', 'Decision candidate: "Quarterly onboarding Runbook refresh" — confidence 0.87'),
      l('결정 후보 추출: "Backlog MoSCoW 재우선순위" — 신뢰도 0.83', 'Decision candidate: "Re-prioritise backlog (MoSCoW)" — confidence 0.83'),
      l('결정 후보 추출: "AI 파이프라인 3개 → 5개 확장" — 신뢰도 0.95', 'Decision candidate: "Expand AI pipelines 3 → 5" — confidence 0.95'),
      l('결정 후보 추출: "스프린트 주기 2주 → 1주 실험" — 신뢰도 0.78', 'Decision candidate: "Trial 1-week sprints" — confidence 0.78'),
      l('결정 후보 추출: "SSOT: Drive 민감문서 정책 갱신" — 신뢰도 0.89', 'Decision candidate: "SSOT: update Drive sensitive-doc policy" — confidence 0.89'),
    ] },
    { cls: 'w', pipe: '[pr→prd]', msgs: [
      l('PR #214 머지 → PRD 변경로그 갱신 (auth-flow v2)', 'PR #214 merged → PRD changelog updated (auth-flow v2)'),
      l('PR #217 머지 → PRD 변경로그 갱신 (design-token sync)', 'PR #217 merged → PRD changelog updated (design-token sync)'),
      l('PR #221 머지 → PRD 변경로그 갱신 (backlog-api)', 'PR #221 merged → PRD changelog updated (backlog-api)'),
      l('PR #229 머지 → PRD 변경로그 갱신 (OKR-widget)', 'PR #229 merged → PRD changelog updated (OKR-widget)'),
      l('PR #233 머지 → PRD 변경로그 갱신 (runbook-v3)', 'PR #233 merged → PRD changelog updated (runbook-v3)'),
    ] },
    { cls: 'w', pipe: '[github→news]', msgs: [
      l('개발 뉴스: 커밋 17 · 버그 2건 해결 · 신규 Epic 1', 'Dev news: 17 commits · 2 bugs fixed · 1 new epic'),
      l('개발 뉴스: PR 12건 리뷰 · Backlog -8% · 배포 성공', 'Dev news: 12 PRs reviewed · backlog -8% · deploy OK'),
      l('개발 뉴스: 스프린트 속도 +11% · 이슈 close율 94%', 'Dev news: velocity +11% · issue close rate 94%'),
      l('개발 뉴스: Auth 모듈 리팩토링 · 테스트 커버리지 87%', 'Dev news: Auth module refactor · test coverage 87%'),
    ] },
  ],
}

export type DagCopy = typeof COPY
