// 창고물류 이관 개선 TF — 사실 · 배치 치수 · 수량 · 타입(글자는 copy.ts, 계산은 model.ts).
// 사실(출처: src/scenes/gantt-cpm/data.ts · p-samsung):
//  - 제조·영업 간 재고 이관이 전산화되지 않아 재고 정확도가 낮고 과잉·부족 재고가 반복
//  - 삼성전자 상생협력 아카데미 연계, 구매·영업·제조·생산관리 4직능 TF, 3개월(2023.03–05) 리딩
//  - 면책 구역 지정 + 제조→영업 재고 이관 전산 프로세스 개선 → 재고회전율 +17%
// 팔레트 수(상자 개수)는 예시다. 개선 후 총재고 = 개선 전 / 1.17 (같은 출고량에서 회전율 +17%).

export const BG = '#050607'
export const TURNOVER_PCT = 17

/** 개선 전/후 팔레트 수(예시). 50 → 43(+출하 7). */
export const STOCK = {
  before: { mfg: 34, floor: 12, sales: 4 },
  after: { mfg: 22, sales: 21, shipped: 7 },
} as const

/** 랙: 5열 × 4단 × 2열(뒤/앞). */
export const COLS = 5
export const LEVELS = 4
export const PITCH_X = 0.68
export const PITCH_Y = 0.62
export const ROW_Z = [-0.3, 0.32] as const
export const RACK_W = COLS * PITCH_X
export const RACK_D = 1.24
export const SHELF_Y0 = 0.1
export const BOX = { w: 0.5, h: 0.42, d: 0.48 } as const
export const MFG_X = -4.35
export const SALES_X = 4.35

/** 컨베이어(제조 → 영업), 랙 앞. */
export const CONV_Z = 1.55
export const CONV_X0 = -2.75
export const CONV_X1 = 2.75
export const BELT_Y = 0.42
/** 출하 — 영업창고 오른쪽으로 빠져나간다. */
export const SHIP_X = 7.3

/** 개선 전 바닥 적치(엉뚱한 곳에 정체된 재고) 자리 = 개선 후 지정되는 면책 구역. */
export const ZONE = { x0: -1.95, x1: 1.95, z0: 2.25, z1: 3.35 } as const

/** 바닥 적치 상자의 1단 개수(나머지는 그 위 2단). */
export const FLOOR_BASE = 8

/** 개선 전 영업창고에 차 있는 칸(`열-단-줄`). */
export const SALES_BEFORE = ['0-0-1', '2-0-1', '3-0-0', '4-0-1'] as const

/** 상자 하나의 이동 구간 길이(블렌드 p 기준). */
export const MOVE_SPAN = 0.55

/** 개선 후 컨베이어를 계속 흐르는 상자 수. */
export const FLOW_N = 6

export type V3 = [number, number, number]
export type Place = 'mfg' | 'sales' | 'floor' | 'ship'

export type Crate = {
  from: V3
  to: V3
  fromAt: Place
  toAt: Place
  /** 바닥 적치 상자의 기울기(rad). */
  yaw: number
  /** 이동 시작(블렌드 p 기준, 0..1). 움직이지 않는 상자는 -1. */
  start: number
  path: V3[]
  /** path 누적 길이. */
  lens: number[]
}
