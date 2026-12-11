// x-kip-evidence — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 사내 문서 RAG 콘솔이 실제로 띄우는 것만 — 질의 · 출처 위치 · 답변 · 평가 지표. 기능 설명 · 단계 캡션은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  aria: l('KIP · 근거 위치', 'KIP · evidence locators'),
  title: l('KIP · 문서 검색', 'KIP · Document search'),
  queryLabel: l('질의', 'query'),
  // 색인 문서가 한국어라 EN 에서도 질의는 원문 그대로 — 뜻은 gloss 로
  query: l('용착 조건 변경 이력', '용착 조건 변경 이력'),
  queryGloss: l('', 'weld condition change history'),
  core: l('retrieval service', 'retrieval service'),
  tableTag: l('표 청크', 'table chunk'),
  cardHead: l('답변', 'answer'),
  cardMeta: l('출처 3건', '3 sources'),
  // SOURCES 와 같은 순서
  locators: [
    l('WPS_weld_rev3.hwpx · p.3 · 표 2', 'WPS_weld_rev3.hwpx · p.3 · table 2'),
    l('ECN_0417.pdf · p.12 · block 4', 'ECN_0417.pdf · p.12 · block 4'),
    l('weld_cond_log.xlsx · Sheet2 · A14:F18', 'weld_cond_log.xlsx · Sheet2 · A14:F18'),
  ],
  // SOURCES 와 같은 순서 — 답변 문장 [n] 이 출처 n 을 가리킨다
  claims: [
    l('용착 조건표 rev.3 개정', 'Weld condition table revised (rev.3)'),
    l('공정 변경 통보 승인', 'Process change notice approved'),
    l('변경 이력 시트 기록', 'Change logged in history sheet'),
  ],
  // SURFACES 와 같은 순서
  surfaces: [l('CLI · 버전 고정 JSON', 'CLI · versioned JSON'), l('REST · OpenAPI', 'REST · OpenAPI'), l('MCP · agent', 'MCP · agent')],
  // METRICS 와 같은 순서
  metrics: [
    { label: l('lexical Recall@10', 'lexical Recall@10'), note: l('', '') },
    { label: l('MRR', 'MRR'), note: l('', '') },
    { label: l('ACL 유출', 'ACL leaks'), note: l('건', '') },
    { label: l('raw 파싱', 'raw parsing'), note: l('public PDF 6종', '6 public PDFs') },
  ],
}
