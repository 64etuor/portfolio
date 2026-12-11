// x-notion-os — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 운영 OS 에 실제로 붙는 이름만 — 하위 시스템 이름 · 핵심 항목 2~3개 · 결과 지표. 내부 DB 이름 · 설명 문단은 두지 않는다.
// 사실 출처: src/scenes/gantt-cpm/data.ts (p-notion), 이전 씬 src/scenes/pipeline-dag/copy.ts.

import { l } from '../_host/copy'

export const COPY = {
  aria: l(
    'Notion 조직 운영 OS — 흩어진 문서가 단일 정본으로 모여 7개 하위 시스템을 돌린다',
    'Notion operating system — scattered documents pulled into one source of truth that runs seven subsystems',
  ),
  title: l('Notion 조직 운영 OS', 'Notion Operating System'),
  core: l('단일 정본', 'Single source'),
  scattered: l('분산 문서', 'Scattered docs'),
  heroUnit: l('하위 시스템', 'subsystems'),
  heroSub: l('1인 설계 · 구축 · 운영 중', 'Designed · built · run solo'),
  hint: l('모듈 클릭', 'Click a module'),
  // data.ts MODULES 와 같은 순서
  modules: [
    { name: l('SSOT 거버넌스', 'SSOT governance'), keys: [l('정본 위치', 'Canonical home'), l('문서 생명주기', 'Doc lifecycle'), l('공유 · 권한 정책', 'Sharing policy')] },
    { name: l('개발문서 허브', 'Dev docs hub'), keys: [l('아키텍처 문서', 'Architecture docs'), l('개발 가이드', 'Dev guides'), l('변경로그', 'Changelog')] },
    {
      name: l('백로그 · 에픽 · PRD', 'Backlog · Epic · PRD'),
      keys: [
        l('아이디어 → PRD → 백로그 → 완료', 'Idea → PRD → Backlog → Done'),
        l('에픽 → 스토리 → 태스크', 'Epic → Story → Task'),
        l('이슈 트래커 대체', 'Replaces the issue tracker'),
      ],
    },
    {
      name: l('Decision OS', 'Decision OS'),
      keys: [l('결정 → 원장', 'Decision → Ledger'), l('액션 아이템 · 담당 · 기한', 'Action items · owner · due'), l('Boost / Drag 리뷰', 'Boost / Drag review')],
    },
    {
      name: l('OKR · KPI', 'OKR · KPI'),
      keys: [l('분기 OKR', 'Quarterly OKR'), l('월간 KPI 체크인', 'Monthly KPI check-in'), l('액션 완료 → KR 진척', 'Action done → KR progress')],
    },
    { name: l('운영 · 보안 Runbook', 'Ops · security runbooks'), keys: [l('배포 체크리스트', 'Deploy checklist'), l('온보딩', 'Onboarding'), l('장애 대응', 'Incident response')] },
    {
      name: l('연계', 'Integrations'),
      keys: [l('GitHub · Drive 연동', 'GitHub · Drive sync'), l('AI 회의록 → 결정 후보', 'AI: notes → decision candidates'), l('Google Workspace 세팅', 'Google Workspace setup')],
    },
  ],
}
