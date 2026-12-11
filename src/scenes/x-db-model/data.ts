// DB 모델링 씬의 사실 — 26 테이블 MES 스키마(컬럼 · FK · 도메인 · 배치)와 흩어진 엑셀 시트(정규화 전 원천).
// 출처: 기존 db-architecture 씬의 MES 모델(PostgreSQL · 정규화 스키마). 글자는 copy.ts, 파생값은 model.ts.

export const BG = '#05070a'

/** 도메인 — copy.domains 와 같은 순서. */
export const DOMAINS = ['master', 'production', 'quality', 'trace'] as const
export type Domain = (typeof DOMAINS)[number]

/**
 * 컬럼 표기: 'name' · 'name:pk' · 'name>parent'(FK) · 'name:pk>parent'(PK 이면서 FK).
 * 컬럼은 DDL 순서(PK 먼저). model.ts 의 parseColumn 이 푼다.
 */
export type ColumnSpec = string

export interface TableSpec {
  name: string
  domain: Domain
  /** 바닥 평면 위치(월드 단위). y 는 0 기준. */
  x: number
  z: number
  cols: readonly ColumnSpec[]
}

export const TABLES: readonly TableSpec[] = [
  // ── 마스터 ──
  { name: 'supplier', domain: 'master', x: -2.35, z: -3.0, cols: ['supplier_id:pk', 'supplier_name', 'country', 'quality_grade', 'active'] },
  {
    name: 'material_master',
    domain: 'master',
    x: -0.9,
    z: -3.0,
    cols: ['material_no:pk', 'material_name', 'material_type', 'unit', 'safety_stock', 'lot_control', 'supplier_id>supplier'],
  },
  { name: 'product_master', domain: 'master', x: 0.55, z: -3.0, cols: ['product_key:pk', 'product_no', 'product_name', 'line', 'type', 'version'] },
  { name: 'customer', domain: 'master', x: 2.0, z: -3.0, cols: ['customer_key:pk', 'customer_name', 'region'] },
  { name: 'defect_code', domain: 'master', x: 3.45, z: -3.0, cols: ['code:pk', 'description', 'process', 'severity'] },
  {
    name: 'equipment',
    domain: 'master',
    x: -2.35,
    z: -1.85,
    cols: ['equipment_id:pk', 'station_id>operation_station', 'equipment_name', 'opcua_node', 'plc_tag', 'status', 'installed_at'],
  },
  {
    name: 'operation_station',
    domain: 'master',
    x: -0.9,
    z: -1.85,
    cols: ['station_id:pk', 'process_code>process_master', 'station_name', 'line', 'capacity_per_shift', 'active'],
  },
  { name: 'process_master', domain: 'master', x: 0.55, z: -1.85, cols: ['process_code:pk', 'process_name', 'line', 'seq_group', 'qc_required'] },
  {
    name: 'routing_step',
    domain: 'master',
    x: 2.0,
    z: -1.85,
    cols: ['routing_id:pk', 'product_key>product_master', 'process_code>process_master', 'step_no', 'std_cycle_sec', 'std_mh', 'active'],
  },
  { name: 'operator', domain: 'master', x: 3.45, z: -1.85, cols: ['operator_id:pk', 'operator_name', 'team', 'line', 'role', 'active'] },
  // ── 생산 ──
  { name: 'bom_header', domain: 'production', x: -5.6, z: 0.1, cols: ['bom_id:pk', 'product_key>product_master', 'bom_type', 'version', 'created_at'] },
  {
    name: 'purchase_order',
    domain: 'production',
    x: -4.15,
    z: 0.1,
    cols: ['po_no:pk', 'customer_key>customer', 'project_name', 'po_qty', 'created_date'],
  },
  {
    name: 'work_order',
    domain: 'production',
    x: -2.7,
    z: 0.1,
    cols: ['wo_no:pk', 'po_no>purchase_order', 'product_key>product_master', 'line', 'plan_qty', 'cum_prod_qty', 'status', 'opened_at'],
  },
  {
    name: 'bom_line',
    domain: 'production',
    x: -5.6,
    z: 1.35,
    cols: ['id:pk', 'bom_id>bom_header', 'parent_id>bom_line', 'component_no', 'component_name', 'qty_per', 'make_buy'],
  },
  {
    name: 'production_result',
    domain: 'production',
    x: -4.15,
    z: 1.35,
    cols: ['id:pk', 'wo_no>work_order', 'prod_date', 'shift', 'process', 'prod_qty', 'input_mh', 'lost_mh', 'lost_desc'],
  },
  {
    name: 'material_issue',
    domain: 'production',
    x: -2.7,
    z: 1.35,
    cols: ['issue_id:pk', 'wo_no>work_order', 'lot_no>inventory_lot', 'material_no>material_master', 'issued_qty', 'issued_at', 'operator_id>operator', 'issue_reason'],
  },
  {
    name: 'attendance_raw',
    domain: 'production',
    x: -4.15,
    z: 2.6,
    cols: ['id:pk', 'rec_date', 'line', 'direct_cnt', 'overtime_min', 'break_min', 'planned_stop_min', 'material_min'],
  },
  // ── 추적 ──
  {
    name: 'inventory_lot',
    domain: 'trace',
    x: -0.95,
    z: 0.55,
    cols: ['lot_no:pk', 'material_no>material_master', 'supplier_id>supplier', 'received_at', 'qty_received', 'qty_available', 'qc_status', 'expire_at'],
  },
  {
    name: 'serial_unit',
    domain: 'trace',
    x: 0.5,
    z: 0.55,
    cols: ['sn:pk', 'wo_no>work_order', 'product_key>product_master', 'serial_level', 'current_process>process_master', 'current_status', 'created_at', 'closed_at'],
  },
  {
    name: 'shipment',
    domain: 'trace',
    x: 1.95,
    z: 0.55,
    cols: ['shipment_id:pk', 'po_no>purchase_order', 'customer_key>customer', 'ship_date', 'ship_status', 'destination', 'created_at'],
  },
  {
    name: 'serial_genealogy',
    domain: 'trace',
    x: -0.25,
    z: 1.85,
    cols: ['parent_sn:pk>serial_unit', 'child_sn:pk>serial_unit', 'issue_id>material_issue', 'assembled_at', 'operator_id>operator', 'station_id>operation_station'],
  },
  {
    name: 'shipment_serial',
    domain: 'trace',
    x: 1.25,
    z: 1.85,
    cols: ['shipment_id:pk>shipment', 'sn:pk>serial_unit', 'packed_at', 'pack_operator_id>operator', 'container_no'],
  },
  // ── 품질 ──
  {
    name: 'inspection_result',
    domain: 'quality',
    x: 3.65,
    z: 0.3,
    cols: ['id:pk', 'wo_no>work_order', 'sn', 'process', 'inspection_date', 'result', 'inspector'],
  },
  {
    name: 'defect_history',
    domain: 'quality',
    x: 5.1,
    z: 0.3,
    cols: ['id:pk', 'wo_no>work_order', 'defect_date', 'process', 'defect_code>defect_code', 'defect_qty', 'sn', 'rework_flag'],
  },
  {
    name: 'quality_measurement',
    domain: 'quality',
    x: 3.65,
    z: 1.6,
    cols: ['measurement_id:pk', 'inspection_id>inspection_result', 'sn>serial_unit', 'metric_code', 'metric_value', 'lsl', 'usl', 'unit', 'judgement'],
  },
  {
    name: 'rework_action',
    domain: 'quality',
    x: 5.1,
    z: 1.6,
    cols: ['rework_id:pk', 'defect_id>defect_history', 'sn>serial_unit', 'action_code', 'action_desc', 'operator_id>operator', 'completed_at', 'result'],
  },
]

/**
 * 정규화 전 엑셀 시트 — 시트마다 열 띠(strip)가 어느 테이블로 가는지. copy.sheets 와 같은 순서.
 * 같은 테이블이 여러 시트에 나오면 '중복 컬럼'(고객명 · 품번 · W/O 를 시트마다 복붙).
 */
export const SHEETS: readonly (readonly string[])[] = [
  ['work_order', 'purchase_order', 'customer', 'product_master', 'production_result', 'production_result', 'process_master', 'operator'],
  ['attendance_raw', 'attendance_raw', 'operator', 'operation_station', 'work_order'],
  ['defect_history', 'defect_history', 'defect_code', 'serial_unit', 'work_order', 'process_master', 'rework_action'],
  ['inspection_result', 'quality_measurement', 'quality_measurement', 'serial_unit', 'product_master', 'operator'],
  ['bom_header', 'bom_line', 'bom_line', 'material_master', 'product_master', 'supplier'],
  ['inventory_lot', 'material_master', 'supplier', 'material_issue', 'work_order'],
  ['shipment', 'shipment_serial', 'serial_unit', 'serial_genealogy', 'customer', 'purchase_order'],
  ['routing_step', 'process_master', 'equipment', 'operation_station', 'product_master'],
]

/** 시트의 혼돈 배치(월드) — 위치 · 요/피치/롤(rad). SHEETS 와 같은 순서. */
export const SHEET_POSE: readonly { x: number; y: number; z: number; yaw: number; pitch: number; roll: number }[] = [
  { x: -4.6, y: 2.6, z: 0.4, yaw: 0.62, pitch: -0.3, roll: 0.06 },
  { x: -1.6, y: 3.4, z: -1.6, yaw: 0.38, pitch: -0.38, roll: -0.09 },
  { x: 1.7, y: 3.1, z: -1.2, yaw: 0.16, pitch: -0.28, roll: 0.11 },
  { x: 4.6, y: 2.4, z: 0.2, yaw: 0.02, pitch: -0.34, roll: -0.05 },
  { x: -5.3, y: 1.1, z: 2.6, yaw: 0.66, pitch: -0.18, roll: -0.12 },
  { x: -2.1, y: 1.6, z: 2.9, yaw: 0.44, pitch: -0.22, roll: 0.08 },
  { x: 1.2, y: 1.4, z: 3.1, yaw: 0.24, pitch: -0.16, roll: -0.07 },
  { x: 4.2, y: 0.9, z: 2.8, yaw: 0.08, pitch: -0.24, roll: 0.1 },
]

/** 정착 후 자동 투어 순서(테이블 이름) — 사용자가 고르지 않을 때 차례로 비춘다. */
export const TOUR = ['work_order', 'serial_unit', 'product_master', 'inspection_result', 'bom_line', 'material_issue'] as const

/** 테이블 블록 치수(월드). 컬럼 1개 = 슬랫 1장. */
export const BLOCK = { w: 0.92, d: 0.58, slat: 0.052, pitch: 0.074, spread: 1.15 } as const

/** 시트 열 띠 치수(월드). */
export const STRIP = { w: 0.24, h: 1.2, gap: 0.03 } as const
