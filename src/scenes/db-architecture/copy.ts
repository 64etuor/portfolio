// db-architecture — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 스키마 도구에 실제로 찍히는 것만 — 탭 · 모델 이름 · DDL 주석 · 로그 줄 · 상태 전이 라벨. 설명문 · 기능 칩은 두지 않는다.
// DDL 줄은 정렬 공백까지 한 줄 통째로 쌍으로 둔다(data.ts 가 테이블별로 가져다 쓴다).

import { l } from '../_host/copy'

export const COPY = {
  tabs: {
    erd: l('도메인 ERD', 'Domain ERD'),
    arch: l('데이터 아키텍처', 'Data architecture'),
    sm: l('상태머신 · 재귀쿼리', 'State machine · recursive query'),
  },
  erd: {
    hint: l('드래그 이동 · 스크롤 확대 · 테이블 클릭 → DDL', 'Drag to pan · Scroll to zoom · Click a table for DDL'),
    stats: {
      rows: l('예시 rows', 'sample rows'),
      qps: l('예시 qps', 'sample qps'),
      tx: l('예시 active tx', 'sample active tx'),
      lag: l('예시 repl lag', 'sample repl lag'),
    },
  },
  arch: {
    title: l('공정 데이터 파이프라인', 'Process data pipeline'),
    evtHead: l('예시 변경 이벤트', 'Sample change events'),
    /** {n} = 초당 이벤트 수 */
    evtRate: l('예시 {n} evt/s', 'sample {n} evt/s'),
    legend: {
      input: l('DB 입력', 'DB input'),
      opcua: l('OPC UA 수집', 'OPC UA ingest'),
      store: l('PostgreSQL 저장', 'PostgreSQL store'),
      bi: l('Power BI 출력', 'Power BI output'),
    },
  },
  sm: {
    title: l('상태머신', 'state machine'),
    edges: {
      start: l('생산 시작', 'start run'),
      done: l('목표 달성', 'target met'),
      close: l('최종 확정', 'close out'),
      short: l('자재 부족', 'material short'),
      cancel: l('W/O 취소', 'cancel W/O'),
      restock: l('자재 입고 ↺', 'material in ↺'),
      resume: l('재개 ↺', 'resume ↺'),
    },
  },
  rec: {
    title: l('BOM 다단계 전개', 'Multi-level BOM explosion'),
    sql: {
      head: l('-- BOM 다단계 전개: anchor(루트 부품) + 재귀 멤버', '-- Multi-level BOM explosion: anchor (root part) + recursive member'),
      algo: l('-- 알고리즘: expanded_qty(n) = expanded_qty(n-1) × qty_per', '-- expanded_qty(n) = expanded_qty(n-1) × qty_per'),
    },
  },
  models: {
    mes: {
      label: l('MES 공정 데이터 스키마', 'MES process data'),
      engine: l('PostgreSQL · 정규화 MES 스키마', 'PostgreSQL · normalized MES schema'),
    },
    ebom: {
      label: l('EBOM→MBOM 변환 스키마', 'EBOM→MBOM conversion'),
      engine: l('PostgreSQL · BOM 정규화 스키마', 'PostgreSQL · normalized BOM schema'),
    },
  },

  // ── DDL (MES 모델) ──
  ddlMes: {
    customer: {
      head: l('-- 고객사 마스터 (customer_key: 001 = Pacific Energy, 007 = ACE Power 등)', '-- Customer master (customer_key: 001 = Pacific Energy, 007 = ACE Power, ...)'),
      nf: l('-- 3NF: customer_name을 prod_raw에서 분리 — 부분 함수 종속 제거', '-- 3NF: customer_name moved out of prod_raw — removes partial dependency'),
      region: l('  region        TEXT               -- 글로벌 거래처', '  region        TEXT               -- global accounts'),
      sample: l('-- 실 데이터 예시: 001=Pacific Energy, 007=ACE Power Engineering, 009=ABB s.r.o.', '-- Sample rows: 001=Pacific Energy, 007=ACE Power Engineering, 009=ABB s.r.o.'),
    },
    productMaster: {
      head: l('-- 제품 마스터 (product_key: MM001~MM010, SR001~SR005, SC001~SC004 등)', '-- Product master (product_key: MM001~MM010, SR001~SR005, SC001~SC004, ...)'),
      ver: l('-- EBOM 버전별 분리: 논산 Cell(Ver.1) / 음성 Cell(Ver.2) 등', '-- EBOM by version: Nonsan Cell (Ver.1) / Eumseong Cell (Ver.2), ...'),
      idx: l('-- 복합 인덱스: 라인·타입 기준 필터', '-- Composite index: filter by line, type'),
    },
    purchaseOrder: {
      head: l('-- 수주(P/O) 헤더 — prod_raw의 P/ONo 컬럼 정규화', '-- Purchase order header — normalizes prod_raw.P/ONo'),
      ex: l('-- 예: 23P30073=충주호 소방정, 23P30027=RED project', '-- e.g. 23P30073=Chungjuho fireboat, 23P30027=RED project'),
      idx: l('-- 고객사별 수주 조회', '-- Orders by customer'),
    },
    workOrder: {
      head: l('-- 작업지시(W/O) — prod_raw의 W/ONo 컬럼 정규화', '-- Work order — normalizes prod_raw.W/ONo'),
      ex: l('-- 예: 23P30073KMDL2 → PO 23P30073, 제품 KMD255151E220L2', '-- e.g. 23P30073KMDL2 → PO 23P30073, product KMD255151E220L2'),
      idx: l('-- W/O별 누적 실적 조회', '-- Cumulative output by W/O'),
    },
    productionResult: {
      head: l('-- 공정별 생산실적 (prod_raw 원본 — 정규화 후 팩트 테이블)', '-- Output by process (from prod_raw — fact table after normalization)'),
      procs: l('-- 공정: Cell검사 / Module적층 / Module조립 / ELT / 포장 등', '-- Processes: Cell inspection / Module stacking / Module assembly / ELT / Packing, ...'),
      shift: l("  shift       TEXT NOT NULL CHECK (shift IN ('주간','야간')),", "  shift       TEXT NOT NULL CHECK (shift IN ('DAY','NIGHT')),"),
      process: l("  process     TEXT NOT NULL,  -- 'Cell검사','Module적층','포장'...", "  process     TEXT NOT NULL,  -- 'CELL_INSP','MOD_STACK','PACK'..."),
      inputMh: l('  input_mh    INT  NOT NULL CHECK (input_mh >= 0),  -- 투입 공수(분)', '  input_mh    INT  NOT NULL CHECK (input_mh >= 0),  -- labor input (min)'),
      lostMh: l('  lost_mh     INT,                                  -- 손실 공수(분)', '  lost_mh     INT,                                  -- labor lost (min)'),
      lostDesc: l('  lost_desc   TEXT                                   -- 손실 사유', '  lost_desc   TEXT                                   -- loss reason'),
      idx: l('-- 일자별 W/O별 집계 인덱스', '-- Aggregation index by date, W/O'),
      pk: l('-- BIGSERIAL PK: UNIQUE 제약 중복 차단 대체', '-- BIGSERIAL PK in place of a UNIQUE duplicate guard'),
    },
    attendanceRaw: {
      head: l('-- 일별 인원·공수 원장 (att_raw 정규화 — 3NF)', '-- Daily headcount / labor ledger (att_raw normalized — 3NF)'),
      cols: l('-- 직접직/연장/휴게/계획정지/자재관리 분 단위 기록', '-- Direct labor / overtime / break / planned stop / material handling, in minutes'),
      direct: l('  direct_cnt       INT  NOT NULL,  -- 직접직 인원수', '  direct_cnt       INT  NOT NULL,  -- direct headcount'),
      overtime: l('  overtime_min     INT,            -- 연장(분)', '  overtime_min     INT,            -- overtime (min)'),
      brk: l('  break_min        INT,            -- 휴게시간(분)', '  break_min        INT,            -- break (min)'),
      stop: l('  planned_stop_min INT,            -- 계획정지(분)', '  planned_stop_min INT,            -- planned stop (min)'),
      material: l('  material_min     INT             -- 자재관리(분)', '  material_min     INT             -- material handling (min)'),
      idx: l('-- 라인·날짜 복합 인덱스 (Power BI 집계 가속)', '-- Line + date index (Power BI aggregation)'),
    },
    defectHistory: {
      head: l('-- 불량 이력 (공정별 불량 S/N 및 유형 기록)', '-- Defect history (defective S/N and type per process)'),
      trace: l('-- S/N 기반 추적성: 필드 원자재 불량 리스크 범위 측정 가능', '-- S/N traceability: scopes field defects back to raw material'),
      sn: l('  sn          TEXT,              -- 시리얼 번호 (추적성)', '  sn          TEXT,              -- serial number (traceability)'),
      idx: l('-- S/N 조회: 이력 추적 인덱스', '-- S/N lookup index'),
    },
    defectCode: {
      head: l('-- 불량 유형 코드 마스터 (2NF: defect_history에서 분리)', '-- Defect code master (2NF: split from defect_history)'),
      ex: l('-- 예: DC01=Cell 극성 불량, DA01=외관 스크래치, DV01=전압 이상', '-- e.g. DC01=Cell polarity, DA01=surface scratch, DV01=voltage fault'),
      process: l('  process     TEXT NOT NULL,     -- 해당 공정명', '  process     TEXT NOT NULL,     -- process name'),
    },
    inspectionResult: {
      head: l('-- 검사 실적 (공정별 검사 결과 — Cell검사 / ELT 등)', '-- Inspection results per process (Cell inspection / ELT, ...)'),
      route: l('-- SN 기반 상위 공정 경로 검증: 미등록 제품 투입 차단', '-- S/N route check against upstream process: blocks unregistered units'),
      sn: l('  sn              TEXT NOT NULL,  -- 부품/제품 시리얼 번호', '  sn              TEXT NOT NULL,  -- part / product serial number'),
      process: l("  process         TEXT NOT NULL,  -- 'OCV/IR','ELT','포장'...", "  process         TEXT NOT NULL,  -- 'OCV/IR','ELT','PACK'..."),
      inspector: l('  inspector       TEXT            -- 작업자명', '  inspector       TEXT            -- operator name'),
      idx: l('-- S/N × 공정 복합 인덱스 (경로 검증 쿼리)', '-- S/N × process index (route check query)'),
    },
    bomHeader: {
      head: l('-- BOM 헤더 (EBOM / MBOM 분리 관리)', '-- BOM header (EBOM / MBOM kept separate)'),
      types: l('-- EBOM: Engineering BOM, MBOM: Manufacturing BOM (PostgreSQL 변환 함수 출력)', '-- EBOM: Engineering BOM, MBOM: Manufacturing BOM (output of the PostgreSQL conversion function)'),
      idx: l('-- 제품·타입 복합 인덱스', '-- Product + type index'),
    },
    bomLine: {
      head: l('-- BOM 라인 (자기참조 계층 — 다단계 BOM 전개)', '-- BOM line (self-referencing hierarchy — multi-level explosion)'),
      algo: l('-- PostgreSQL 재귀 CTE 전개 알고리즘: levels(n) = levels(n-1) * qty_per', '-- Recursive CTE explosion: levels(n) = levels(n-1) * qty_per'),
      parent: l('  parent_id      BIGINT  REFERENCES bom_line(id),  -- NULL = 최상위', '  parent_id      BIGINT  REFERENCES bom_line(id),  -- NULL = top level'),
      idxParent: l('-- WITH RECURSIVE BOM 전개: parent_id 인덱스', '-- WITH RECURSIVE explosion: parent_id index'),
      idxRoot: l('-- 루트 부품 partial index', '-- Root part partial index'),
    },
    processMaster: l('-- 공정 마스터: 공정명을 팩트 테이블에서 분리해 명칭 드리프트 차단', '-- Process master: names kept out of fact tables to stop naming drift'),
    routingStep: l('-- 제품별 표준 라우팅. 작업지시는 이 라우팅으로 공정 순서를 검증', '-- Standard routing per product; work orders check process order against it'),
    operationStation: l('-- 작업장/스테이션 마스터: 설비와 실적의 공정 귀속 기준', '-- Station master: maps equipment and output to a process'),
    equipment: l('-- 자체개발 MES 연동 설비. OPC UA node/tag로 공정 데이터를 수집', '-- Equipment linked to the in-house MES; process data via OPC UA node/tag'),
    operator: l('-- 작업자 마스터: 실적·검사·재작업 기록의 책임 주체', '-- Operator master: owner of output, inspection and rework records'),
    supplier: l('-- 공급사 마스터: 자재 lot 추적과 불량 리스크 역추적의 기준', '-- Supplier master: anchors lot tracking and defect back-tracing'),
    materialMaster: l('-- 자재 마스터: BOM component_no와 구매/재고 속성을 분리', '-- Material master: purchasing / stock attributes apart from BOM component_no'),
    inventoryLot: l('-- 입고 lot 원장: 자재 불량 발생 시 사용 W/O와 S/N 범위를 역추적', '-- Receiving lot ledger: traces a bad lot back to its W/Os and S/N range'),
    materialIssue: l('-- W/O별 자재 투입. S/N genealogy와 lot 리스크 범위 계산의 연결 테이블', '-- Material issue per W/O; links S/N genealogy to lot risk scope'),
    serialUnit: l('-- 계층형 S/N 바코드 원장: Cell → Module → Rack/Pack 추적', '-- Hierarchical S/N barcode ledger: Cell → Module → Rack/Pack'),
    serialGenealogy: l('-- S/N 계보: 완제품에서 하위 모듈·자재 lot까지 내려가는 추적 경로', '-- S/N genealogy: finished unit down to modules and material lots'),
    qualityMeasurement: l('-- 검사 측정값: OCV/IR/ELT 등 수치 데이터를 result 헤더에서 분리', '-- Inspection measurements: OCV/IR/ELT values split from the result header'),
    reworkAction: l('-- 재작업 조치 이력: 불량 발생-조치-재검사 사이클을 별도 엔티티로 관리', '-- Rework history: defect → action → re-inspection as its own entity'),
    shipment: l('-- 출하 헤더: 고객/P.O. 단위 출하 상태 관리', '-- Shipment header: status per customer / P.O.'),
    shipmentSerial: l('-- 출하 S/N 라인: 출고 후 필드 클레임에서 제조/자재 이력까지 역추적', '-- Shipment S/N line: traces field claims back to build and material history'),
  },

  // ── DDL (EBOM 모델) ──
  ddlEbom: {
    productMaster: l('-- 제품 마스터 (EBOM 변환 대상 제품 목록)', '-- Product master (products to convert from EBOM)'),
    bomHeader: l('-- BOM 헤더 (EBOM/MBOM 분리 버전 관리)', '-- BOM header (separate EBOM / MBOM versions)'),
    bomLine: {
      head: l('-- BOM 라인 (자기참조 계층 구조)', '-- BOM line (self-referencing hierarchy)'),
      formula: l('-- 전개 공식: expanded_qty(n) = expanded_qty(n-1) × qty_per', '-- Explosion: expanded_qty(n) = expanded_qty(n-1) × qty_per'),
      makeBuy: l('-- make_buy: E=Engineering(설계), EP=Purchased(구매), SC=Sub-Contract', '-- make_buy: E=Engineering, EP=Purchased, SC=Sub-Contract'),
      rec: l('-- WITH RECURSIVE BOM 다단계 전개', '-- WITH RECURSIVE multi-level BOM explosion'),
    },
    componentMaster: {
      head: l('-- 부품 마스터 (3NF: bom_line에서 부품 속성 분리)', '-- Component master (3NF: part attributes split from bom_line)'),
      spec: l('-- spec_json: 전압·용량·규격 등 가변 속성', '-- spec_json: variable attributes (voltage, capacity, grade)'),
    },
    conversionLog: {
      head: l('-- EBOM→MBOM 변환 이력 로그 (PostgreSQL 변환 함수 실행 기록)', '-- EBOM→MBOM conversion log (one row per conversion function run)'),
      by: l('  converted_by TEXT   NOT NULL,  -- 실행자', '  converted_by TEXT   NOT NULL,  -- run by'),
      algo: l('-- 변환 알고리즘: expanded_qty = levels(n-1) * qty_per', '-- Conversion: expanded_qty = levels(n-1) * qty_per'),
      dup: l('-- 중복 방지: UNIQUE(src_bom_id, dst_bom_id, component_no)로 차단', '-- Duplicate guard: UNIQUE(src_bom_id, dst_bom_id, component_no)'),
    },
    duplicateCheck: {
      head: l('-- 중복 부품 검증 테이블 (UNIQUE 제약 위반 후보를 검토 큐로 적재)', '-- Duplicate part check (queues UNIQUE violation candidates for review)'),
      idx: l('-- 중복 조회 partial index', '-- Duplicate lookup partial index'),
    },
  },

  // ── 변경 이벤트 로그 줄 ──
  cdc: {
    prodResult: l(
      'INSERT production_result wo_no=23P30027KMDA1 process=<val>Cell검사</val> prod_qty=615 input_mh=590',
      'INSERT production_result wo_no=23P30027KMDA1 process=<val>CELL_INSP</val> prod_qty=615 input_mh=590'
    ),
    unique: l('UNIQUE 검증: component_no=BUSBAR-001 count=1 → OK', 'UNIQUE check: component_no=BUSBAR-001 count=1 → OK'),
    version: l(
      'UPDATE product_master SET version=<val>2</val> WHERE product_key=MM001 -- 음성 Cell',
      'UPDATE product_master SET version=<val>2</val> WHERE product_key=MM001 -- Eumseong Cell'
    ),
  },

  // ── 아키텍처 흐름 노드 ──
  flow: {
    app: { t: l('MES 입력 화면', 'MES entry screen'), s: l('생산실적·불량·공수 입력', 'Output · defects · labor entry') },
    biz: { t: l('원천 DB 테이블', 'Source tables'), pill: l('정규화 저장', 'normalized') },
    outbox: { s: l('트랜잭션·제약·S/N 계보 저장', 'Transactions · constraints · S/N genealogy') },
    cdc: { s: l('설비 태그 수집·정규화 변환', 'Equipment tag ingest · normalization') },
    kafka: { t: l('Power BI 데이터셋', 'Power BI dataset'), s: l('집계·KPI 모델', 'Aggregates · KPI model') },
    redis: { t: l('생산현황 뷰', 'Production view'), s: l('W/O별 실적 대시보드', 'Output by W/O') },
    es: { t: l('불량현황 뷰', 'Defect view'), s: l('공정별 불량·S/N 추적', 'Defects by process · S/N trace') },
    bq: { t: l('KPI 뷰', 'KPI view'), s: l('공수·OEE·생산성 분석', 'Labor · OEE · productivity') },
  },
}
