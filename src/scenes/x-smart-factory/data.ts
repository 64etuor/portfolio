// 스마트 팩토리 디지털 트윈 — 좌표 · 타이밍 상수(글자는 copy.ts).
// 재고 수량(EA)은 씬 안의 실제 적재 박스 개수를 센 장식 값 — 성과 지표 아님.

export const COLORS = {
  bg: '#05070a',
  phos: '#d7d7d7',
  dim: '#8d8d8d',
  teal: '#4fe0c4',
  blue: '#4ab3cc',
  amber: '#d98a3d',
}

/** 타임라인(초). 0–7s 히어로, 이후 앰비언트 루프. */
export const T = {
  scan0: 0.8,
  scan1: 3.4,
  x0: -10.5,
  x1: 10.5,
  riseDelay: 0.35,
  riseJitter: 0.3,
  riseDur: 1.5,
  panelErp: 4.0,
  panelBarcode: 4.6,
  panelTablet: 5.2,
  hero: 6.6,
  ambientScanStart: 8.5,
  ambientScanPeriod: 11,
  ambientScanDur: 3.2,
}

/** 트윈이 떠오르는 높이. */
export const LIFT = 5.0

export const SYSTEMS: { n: string; at: number }[] = [
  { n: '01', at: T.panelErp },
  { n: '02', at: T.panelBarcode },
  { n: '03', at: T.panelTablet },
]

/** 생산 라인(물리 바닥) — z 위치와 이름. */
export const LINES: { z: number; kind: 'battery' | 'filter' | 'harness' }[] = [
  { z: -2.5, kind: 'battery' },
  { z: 0.1, kind: 'filter' },
  { z: 2.7, kind: 'harness' },
]

export const BENCH_X = [-7.6, -5.6, -3.6, -1.6, 0.4]
export const TABLET_X = 2.0

/** 3D 패널 앵커(트윈 위). */
export const PANELS: { key: 'erp' | 'barcode' | 'tablet'; pos: [number, number, number]; at: number }[] = [
  {
    key: 'erp',
    pos: [-6.2, 8.6, -3.2],
    at: T.panelErp,
  },
  {
    key: 'tablet',
    pos: [0.2, 9.3, -4.6],
    at: T.panelTablet,
  },
  {
    key: 'barcode',
    pos: [6.6, 8.6, -3.4],
    at: T.panelBarcode,
  },
]

/** 재고 태그 — stackIdx 는 build 레이아웃의 pallet/rack 스택 인덱스. 수량은 씬의 실제 박스 수. */
export const STOCK_ITEMS: { code: string }[] = [{ code: 'PLT-01' }, { code: 'PLT-04' }, { code: 'PLT-06' }, { code: 'RACK-A' }]

/** 장식용 바코드 로그(로트 ID 텍스처, 실적 아님). */
export const LOG_IDS = ['LOT-0417', 'LOT-0422', 'LOT-0503', 'LOT-0518', 'LOT-0611', 'LOT-0624', 'LOT-0702', 'LOT-0719']
