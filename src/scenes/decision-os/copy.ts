// decision-os — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 사내 의사결정 도구에 실제로 찍히는 것만 — 패널 이름 · 노드 기록 · 원장 줄 · 축 이름 · 권고. 설명문 · 표어는 두지 않는다.

import { l, type L } from '../_host/copy'

const node = (title: [string, string], desc: [string, string], pos: [string, string][], neg: [string, string][]) => ({
  title: l(...title),
  desc: l(...desc),
  pos: pos.map((p) => l(...p)),
  neg: neg.map((p) => l(...p)),
})

const reco = (head: [string, string], act: [string, string]) => ({ head: l(...head), act: l(...act) })

export const COPY = {
  panels: {
    ctx: l('문제 분류', 'Problem context'),
    dag: l('결정 그래프', 'Decision graph'),
    detail: l('노드 상세', 'Node detail'),
    pipe: l('스코어링 파이프라인', 'Scoring pipeline'),
    ledger: l('결정 원장', 'Decision ledger'),
  },
  ctx: {
    stacey: l('Stacey · 합의 × 확실성', 'Stacey · agreement × certainty'),
    methods: l('적용 기법', 'Methods'),
  },
  dag: {
    run: l('RUN 스코어링', 'RUN scoring'),
    reset: l('뷰 리셋', 'Reset view'),
    prune: l('prune (추정)', 'prune (estimate)'),
    type1: l('type-1 비가역', 'type-1 irreversible'),
    rankFlag: l('RANK · 점수순', 'RANK · by score'),
    note: l('실선 dependency_edge · 점선 hidden_dependency_edge', 'solid dependency_edge · dashed hidden_dependency_edge'),
  },
  detail: {
    vd: l('가치 변위', 'Value displacement'),
    axes: l('5축 스코어', '5-axis score'),
    reco: l('권고 경로', 'Recommended path'),
    type1: l('TYPE-1 비가역', 'TYPE-1 irreversible'),
    type2: l('TYPE-2 가역', 'TYPE-2 reversible'),
    axis: {
      info: l('정보 이득', 'Information gain'),
      irr: l('비가역 위험', 'Irreversibility risk'),
      dep: l('의존성 enable', 'Dependency enablement'),
      ddl: l('마감 압력', 'Deadline pressure'),
      ev: l('증거 준비도', 'Evidence readiness'),
    },
  },
  pipe: {
    gate: l('deps 전부 decided · 미충족 → BLOCK', 'All deps decided · else BLOCK'),
    score: l('5축 가중합 · 고정 가중치', '5-axis weighted sum · fixed weights'),
    cap: l('비가역 위험 ≥ 82 → 상한 70', 'irr ≥ 82 → capped at 70'),
    tiebreak: l('동점 → 위상순서 → ID', 'Ties → topo order → ID'),
  },
  toast: {
    runDone: l('RUN 완료 · det_hash', 'RUN complete · det_hash'),
    pruneOk: l('PRUNE 허용', 'PRUNE allowed'),
    deferred: l('노드 deferred', 'node deferred'),
    superseded: l('원장에 Superseded로 기록', 'logged to ledger as Superseded'),
  },
  live: {
    vdPos: l('Value displacement POSITIVE logged: 트레이드오프 명시', 'Value displacement POSITIVE logged: trade-off stated'),
    vdNeg: l('Value displacement NEGATIVE logged: 추정 편향 가능성 기록', 'Value displacement NEGATIVE logged: possible estimation bias'),
  },
  // NODES 의 id 와 같은 키
  nodes: <Record<string, ReturnType<typeof node>>>{
    'D-01': node(
      ['문제를 어떤 좌표계로 분류할 것인가', 'Which frame classifies the problem?'],
      ['Cynefin/Stacey 좌표계 선택. 이후 모든 분석의 전제.', 'Pick a Cynefin/Stacey frame. Premise for all later analysis.'],
      [
        ['이후 노드의 판단 기준(rubric) 고정', 'Fixes the rubric for every later node'],
        ['잘못된 분석 프레임 조기 차단', 'Blocks a wrong analysis frame early'],
        ['의존성 정렬의 출발점 확보', 'Gives dependency ordering a starting point'],
      ],
      [
        ['좌표계 변경 시 하위 결정 재평가 비용', 'Changing the frame forces downstream re-evaluation'],
        ['조기 확정 시 탐색 폭 축소', 'Locking in early narrows exploration'],
      ]
    ),
    'D-02': node(
      ['DAG를 SSOT로 둘 것인가 (트리는 프로젝션)', 'Make the DAG the SSOT? (tree = projection)'],
      ['트리는 투영. 잘린 엣지는 hidden_dependency_edges로 추적.', 'Tree is a projection. Cut edges tracked as hidden_dependency_edges.'],
      [
        ['다중 의존성을 손실 없이 표현', 'Represents multiple dependencies without loss'],
        ['트리 투영 시 잘린 엣지 보존', 'Keeps edges cut by the tree projection'],
        ['SSOT 단일화로 동기화 충돌 감소', 'Single SSOT means fewer sync conflicts'],
      ],
      [
        ['DAG 유지 비용 증가', 'Higher cost to maintain the DAG'],
        ['위상정렬 사이클 검출 로직 필요', 'Needs cycle detection for topological sort'],
      ]
    ),
    'D-03': node(
      ['상태머신을 append-only로 강제할 것인가', 'Enforce an append-only state machine?'],
      ['Proposed → Decided → Superseded. 덮어쓰기 없음.', 'Proposed → Decided → Superseded. No overwrites.'],
      [
        ['결정 이력·근거 감사 추적', 'Audit trail of decisions and rationale'],
        ['번복도 Superseded로 추적', 'Reversals tracked as Superseded'],
        ['에이전트/사람 동시편집 충돌 표면화', 'Surfaces agent/human concurrent-edit conflicts'],
      ],
      [
        ['원장 용량 증가', 'Ledger grows larger'],
        ['조회 시 최신 유효본 계산 필요', 'Reads must compute the latest valid version'],
      ]
    ),
    'D-04': node(
      ['무엇을 먼저 정할 것인가 (순서 우선순위)', 'What to decide first? (order priority)'],
      ['중요도가 아닌 의존성(topological) 순서로 결정.', 'Order by dependency (topological), not importance.'],
      [
        ['선행 결정이 후행 결정을 enable', 'Earlier decisions enable later ones'],
        ['재작업/되돌림 최소화', 'Minimizes rework and rollbacks'],
        ['병렬 가능 분기 식별', 'Identifies branches that can run in parallel'],
      ],
      [
        ['위상 변화 시 재정렬 필요', 'Re-sort needed when the topology changes'],
        ['우선순위 ≠ 중요도, 직관과 충돌', 'Priority ≠ importance clashes with intuition'],
      ]
    ),
    'D-05': node(
      ['Pruning을 어떤 근거로 허용할 것인가', 'On what grounds to allow pruning?'],
      ['확인된 사실로만 pruning. 추정 기반은 엔진 차단. type-1 취급.', 'Prune on confirmed facts only; estimates are engine-blocked. Treated as type-1.'],
      [
        ['탐색공간 축소로 결정 가속', 'Smaller search space, faster decisions'],
        ['검증된 사실 기반', 'Rests on verified facts'],
        ['비가역 손실을 사실로만 정당화', 'Irreversible loss justified by facts only'],
      ],
      [
        ['사실 검증 비용·지연', 'Cost and delay of verifying facts'],
        ['과도 보수 시 탐색 정체', 'Over-caution can stall exploration'],
      ]
    ),
    'D-06': node(
      ['불확실 노드를 보류(defer)할 것인가 가지치기할 것인가', 'Defer or prune uncertain nodes?'],
      ['Deferred ≠ pruned. 가역이면 보류 + 재방문 트리거.', 'Deferred ≠ pruned. If reversible: defer + revisit trigger.'],
      [
        ['성급한 비가역 결정 회피', 'Avoids hasty irreversible decisions'],
        ['정보 도착 시 재평가 가능', 'Re-evaluated when information arrives'],
        ['미지 항목을 구조로 보존', 'Unknowns kept as structured records'],
      ],
      [
        ['보류 항목 누적 시 인지부하', 'Cognitive load as deferred items pile up'],
        ['재방문 트리거 운영 비용', 'Cost of running revisit triggers'],
      ]
    ),
    'D-07': node(
      ['인간 편집과 에이전트 동기화 충돌을 어떻게 해소할 것인가', 'Resolve human-edit vs agent-sync conflicts?'],
      ['Last Edited At > Last Agent Sync At 이면 사람 편집 보호.', 'If Last Edited At > Last Agent Sync At, protect the human edit.'],
      [
        ['사람의 편집 보존', 'Preserves human edits'],
        ['무단 덮어쓰기 방지', 'Prevents silent overwrites'],
        ['충돌을 reconcile 단계로 표면화', 'Surfaces conflicts as an explicit reconcile step'],
      ],
      [
        ['reconcile 단계의 지연', 'Delay from the reconcile step'],
        ['타임스탬프 정합성 의존', 'Depends on timestamp consistency'],
      ]
    ),
    'D-08': node(
      ['가치 변위를 모든 결정의 1급 산출물로 둘 것인가', 'Value displacement as a first-class output?'],
      ['결정마다 Positive/Negative 변위 명시. Magnitude = Scale × Reversibility.', 'Each decision states Positive/Negative displacement. Magnitude = Scale × Reversibility.'],
      [
        ['트레이드오프 가시화', 'Trade-offs made visible'],
        ['Magnitude로 결정 무게 정량화', 'Magnitude quantifies decision weight'],
        ['회고 시 변위 검증 가능', 'Displacement verifiable in retrospectives'],
      ],
      [
        ['결정마다 변위 기술 부담', 'Every decision must describe its displacement'],
        ['주관 개입 시 변위 추정 편향', 'Subjectivity can bias displacement estimates'],
      ]
    ),
  },
  // LEDGER 의 id 와 같은 키
  ledger: <Record<string, L>>{
    'L-006': l('가치 변위(Positive/Negative) 필수 산출물화 — Magnitude=Scale×Reversibility', 'Value displacement (Pos/Neg) required on every decision — Magnitude=Scale×Reversibility'),
    'L-005': l('Pruning은 확인된 사실로만. 추정 기반 pruning 엔진 차단', 'Pruning on confirmed facts only; estimate-based pruning engine-blocked'),
    'L-004': l('결정 순서 = 위상정렬(dependency-first)', 'Decision order = topological sort (dependency-first)'),
    'L-003': l('상태머신 append-only 확정 (Proposed→Decided→Superseded)', 'Append-only state machine (Proposed→Decided→Superseded)'),
    'L-002': l('트리를 SSOT로 — DAG=SSOT(L-001 계열)로 대체됨', 'Tree as SSOT — superseded by DAG=SSOT (L-001 line)'),
    'L-001': l('문제 좌표계 먼저 분류(Cynefin/Stacey)', 'Classify the problem frame first (Cynefin/Stacey)'),
  },
  preserved: {
    assume: [
      l('회의록 1건당 평균 3.2개 결정 추출(파일럿 표본)', 'Avg 3.2 decisions extracted per meeting note (pilot sample)'),
      l('재방문 트리거는 주 1회 배치로 충분', 'Weekly batch is enough for revisit triggers'),
      l('사람의 편집 타임스탬프는 신뢰 가능(NTP 동기)', 'Human edit timestamps are reliable (NTP-synced)'),
    ],
    unknown: [
      l('Superseded 결정의 장기 조회 비용 곡선', 'Long-term read-cost curve of Superseded decisions'),
      l('hidden_dependency_edges가 트리 가독성에 미치는 임계점', 'Point where hidden_dependency_edges hurt tree readability'),
      l('에이전트 동기화 주기의 최적값', 'Optimal agent sync interval'),
    ],
    open: [
      l('비가역 위험 cap 임계값은 도메인마다 달라야 하는가?', 'Should the irreversibility cap threshold vary by domain?'),
      l('보류(defer) 누적 상한을 둘 것인가?', 'Should deferred items have a cap?'),
      l('가치 변위의 주관성을 어떻게 캘리브레이션할 것인가?', 'How do we calibrate subjective value displacement?'),
    ],
  },
  // CTX 의 키와 같은 키. domains 는 CTX.domains 와 같은 순서
  contexts: <Record<string, { stacey: L; zone: L; domains: L[]; type1: ReturnType<typeof reco>; type2: ReturnType<typeof reco> }>>{
    complicated: {
      stacey: l('합의 높음 · 확실성 중간', 'High agreement · medium certainty'),
      zone: l('분석 가능 · good practice', 'Analyzable · good practice'),
      domains: [l('감지', 'sense'), l('분석(전문가)', 'analyze (expert)'), l('대응', 'respond'), l('good practice', 'good practice')],
      type1: reco(['Type-1 × 분석 가능', 'Type-1 × analyzable'], ['Pre-mortem 필수 → RAPID로 권한 확정', 'Mandatory pre-mortem → assign authority via RAPID']),
      type2: reco(['Type-2 가역', 'Type-2 reversible'], ['OODA 빠른 순환 · 분석·실행 병행', 'Fast OODA loop · analyze and execute in parallel']),
    },
    complex: {
      stacey: l('합의 낮음 · 확실성 낮음', 'Low agreement · low certainty'),
      zone: l('실험 탐색 · emergent', 'Probe · emergent'),
      domains: [l('탐침(실험)', 'probe'), l('감지', 'sense'), l('대응', 'respond'), l('emergent practice', 'emergent practice')],
      type1: reco(['Type-1 × 복잡', 'Type-1 × complex'], ['Type-2로 쪼개 가역화하거나 보류', 'Split into Type-2 steps or defer']),
      type2: reco(['Type-2 × 복잡', 'Type-2 × complex'], ['safe-to-fail probe 병렬 가동 후 결론', 'Run safe-to-fail probes in parallel, then decide']),
    },
    chaotic: {
      stacey: l('합의 · 확실성 모두 낮음', 'No agreement · no certainty'),
      zone: l('혼돈 · act-first', 'Chaotic · act first'),
      domains: [l('행동(즉시)', 'act (now)'), l('감지', 'sense'), l('대응', 'respond'), l('novel practice', 'novel practice')],
      type1: reco(['혼돈', 'Chaotic'], ['OODA Act 먼저 → 안정화 후 재분류', 'OODA Act first → stabilize, then reclassify']),
      type2: reco(['혼돈', 'Chaotic'], ['OODA Act 먼저 → 안정화 후 재분류', 'OODA Act first → stabilize, then reclassify']),
    },
    clear: {
      stacey: l('합의 높음 · 확실성 높음', 'High agreement · high certainty'),
      zone: l('명백 · best practice', 'Clear · best practice'),
      domains: [l('감지', 'sense'), l('범주화', 'categorize'), l('대응', 'respond'), l('best practice', 'best practice')],
      type1: reco(['명백', 'Clear'], ['RAPID로 즉시 결정 · 절차화 대상', 'Decide now via RAPID · candidate for SOP']),
      type2: reco(['명백', 'Clear'], ['RAPID로 즉시 결정 · 절차화 대상', 'Decide now via RAPID · candidate for SOP']),
    },
  },
}
