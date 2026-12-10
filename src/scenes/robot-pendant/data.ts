import type { RobotCopy } from './types'

export type CompanyKey = 'eun' | 'elen' | 'sol' | 'mir'
type CodeChunk = [kind: 'mv' | 'pt' | 'sp' | 'cm', text?: string]
export type Six = [number, number, number, number, number, number]
export type IoKey = 'do1' | 'do2' | 'ro2' | 'do5' | 'do6' | 'di10' | 'di15' | 'di16' | 'di1' | 'do8'

export interface Company {
  color: string
  cls: string
}

export interface Waypoint {
  id: number
  co: CompanyKey
  speed: number
  motn: string
  code: CodeChunk[]
  period: string
  tool: string
  pose: Six
  world: Six
  joint: Six
  weld?: {
    force: number
    cur: number
    on: number
    hold: number
  }
}

export type ProgramRow =
  | { t: 'mv'; wp: number }
  | { t: 'hdr' | 'set' | 'cm' | 'io' | 'end'; code: CodeChunk[] }

export interface IoMapItem {
  id: string
  k: IoKey
  r?: boolean
}

export const COMPANY: Record<CompanyKey, Company> = {
  eun: { color: '#ff7a8a', cls: 'b-eun' },
  elen: { color: '#ffb454', cls: 'b-elen' },
  sol: { color: '#54d6ff', cls: 'b-sol' },
  mir: { color: '#c9a3ff', cls: 'b-mir' },
}

/* Each waypoint carries authentic teach-pendant readouts.
   world = [X,Y,Z (mm), W,P,R (deg)]  · joint = [J1..J6 (deg)]
   weld  = 스팟 용접 스케줄(예시값 [확인필요]) — 가압력/전류/통전/홀드
   [확인필요] 모든 좌표·관절각·용접조건은 실제 작업 방식 기반 예시값(실측 아님). */
export const WAYPOINTS: Waypoint[] = [
  {
    id: 1,
    co: 'eun',
    speed: 30,
    motn: 'FINE',
    code: [
      ['mv', 'J'],
      ['pt', ' P[1]'],
      ['sp', ' 30% FINE'],
    ],
    period: 'SPOT WELD TEACH · P[1] APPROACH',
    tool: 'UT:1 [WELD-GUN]',
    pose: [-42, 28, -38, 0, 35, 10],
    world: [537.2, 164.4, 312.8, 178.5, 1.2, -90.0],
    joint: [-42.0, 28.4, -38.1, 0.2, 35.6, 9.8],
  },
  {
    id: 2,
    co: 'eun',
    speed: 10,
    motn: 'FINE',
    weld: { force: 2.45, cur: 9.6, on: 14, hold: 10 },
    code: [
      ['mv', 'L'],
      ['pt', ' P[2]'],
      ['sp', ' 10% FINE'],
    ],
    period: 'SPOT WELD SEQ · SQZ DO[1] / WELD DO[2]',
    tool: 'UT:1 [WELD-GUN]',
    pose: [-8, 52, -64, 5, 40, -12],
    world: [612.0, 88.6, 241.5, 179.2, 0.4, -90.4],
    joint: [-8.0, 52.1, -64.3, 5.1, 40.2, -12.4],
  },
  {
    id: 3,
    co: 'eun',
    speed: 10,
    motn: 'FINE',
    weld: { force: 1.9, cur: 7.8, on: 9, hold: 8 },
    code: [
      ['mv', 'L'],
      ['pt', ' P[3]'],
      ['sp', ' 10% FINE'],
    ],
    period: 'SPOT WELD SEQ · SD=2 (THIN)',
    tool: 'UT:1 [WELD-GUN]',
    pose: [6, 44, -56, -3, 38, -6],
    world: [648.3, 12.1, 268.9, 179.8, -0.6, -89.7],
    joint: [6.0, 44.2, -56.0, -3.1, 38.4, -6.2],
  },
  {
    id: 4,
    co: 'eun',
    speed: 25,
    motn: 'CNT10',
    weld: { force: 2.45, cur: 9.4, on: 14, hold: 10 },
    code: [
      ['mv', 'L'],
      ['pt', ' P[4]'],
      ['sp', ' 25% CNT10'],
    ],
    period: 'SPOT WELD SEQ · SD=1 / CNT10',
    tool: 'UT:1 [WELD-GUN]',
    pose: [22, 36, -48, -6, 34, 4],
    world: [690.7, -64.2, 290.1, 178.9, 1.0, -90.2],
    joint: [22.0, 36.3, -48.1, -6.0, 34.1, 4.4],
  },
  {
    id: 5,
    co: 'eun',
    speed: 30,
    motn: 'FINE',
    code: [
      ['mv', 'J'],
      ['pt', ' P[5]'],
      ['sp', ' 30% FINE'],
    ],
    period: 'GUN RETRACT · RO[2] CHK',
    tool: 'UT:1 [WELD-GUN]',
    pose: [18, 30, -42, 0, 30, 8],
    world: [661.4, -52.0, 360.6, 179.0, 0.2, -90.0],
    joint: [18.0, 30.1, -42.2, 0.1, 30.3, 8.2],
  },
  {
    id: 6,
    co: 'elen',
    speed: 50,
    motn: 'CNT30',
    code: [
      ['mv', 'J'],
      ['pt', ' P[6]'],
      ['sp', ' 50% CNT30'],
    ],
    period: 'PLC SEQ · STEP · INTERLOCK',
    tool: 'UT:2 [EXTRACT-ARM]',
    pose: [30, 40, -50, -8, 30, 24],
    world: [502.8, -210.5, 232.0, 174.6, -2.4, -78.1],
    joint: [30.0, 40.2, -50.1, -8.2, 30.0, 24.3],
  },
  {
    id: 7,
    co: 'sol',
    speed: 60,
    motn: 'CNT30',
    code: [
      ['mv', 'L'],
      ['pt', ' P[7]'],
      ['sp', ' 60% CNT30'],
    ],
    period: 'EXTRACT · DO[6] GATE CUT',
    tool: 'UT:2 [EXTRACT-ARM]',
    pose: [44, 30, -42, -4, 26, 30],
    world: [430.1, -298.7, 270.4, 171.0, -3.8, -70.5],
    joint: [44.0, 30.4, -42.0, -4.1, 26.2, 30.1],
  },
  {
    id: 8,
    co: 'mir',
    speed: 80,
    motn: 'FINE',
    code: [
      ['mv', 'J'],
      ['pt', ' P[8]'],
      ['sp', ' 80% FINE'],
    ],
    period: 'JIG INTERLOCK · CLAMP CHK → ENTER',
    tool: 'UT:3 [JIG-EOAT]',
    pose: [64, 18, -30, 12, 48, -20],
    world: [318.5, -402.9, 188.7, 165.2, -6.1, -58.3],
    joint: [64.0, 18.3, -30.2, 12.1, 48.0, -20.4],
  },
  {
    id: 9,
    co: 'mir',
    speed: 80,
    motn: 'FINE',
    code: [
      ['mv', 'L'],
      ['pt', ' P[9]'],
      ['sp', ' 80% FINE'],
    ],
    period: 'JIG · DI[16]=ON → RETRACT',
    tool: 'UT:3 [JIG-EOAT]',
    pose: [50, 24, -36, 6, 40, -10],
    world: [372.0, -344.1, 256.3, 168.7, -4.0, -64.9],
    joint: [50.0, 24.2, -36.1, 6.0, 40.3, -10.2],
  },
  {
    id: 10,
    co: 'elen',
    speed: 60,
    motn: 'FINE',
    code: [
      ['mv', 'J'],
      ['pt', ' P[10]'],
      ['sp', ' 60% FINE'],
    ],
    period: 'HOME · END OF CYCLE',
    tool: 'UT:1 [WELD-GUN]',
    pose: [0, 12, -18, 0, 22, 0],
    world: [480.0, 0.0, 480.0, 180.0, 0.0, -90.0],
    joint: [0.0, 12.0, -18.0, 0.0, 22.0, 0.0],
  },
]

/* full teach program listing (TP syntax) — order-of-execution.
   wp = index into WAYPOINTS for move/spot lines that drive arm+detail.
   주석 글자는 copy.ts(prog) 에서 — 마운트 때 푼 copy 로 만든다.
   [확인필요] illustrative speeds/signals — structure reflects real teach workflow. */
export function buildProgramRows(c: RobotCopy['prog']): ProgramRow[] {
  return [
    { t: 'hdr', code: [['cm', '/PROG  SPOT_WLD']] },
    { t: 'hdr', code: [['cm', `/ATTR  GROUP[1] · 6AX · PAYLOAD ${c.payload}`]] },
    {
      t: 'set',
      code: [
        ['sp', 'UFRAME[1]'],
        ['sp', ' UTOOL[1]'],
        ['cm', `   ; ${c.frame}`],
      ],
    },
    { t: 'set', code: [['sp', 'PAYLOAD[2]'], ['cm', '            ; SERVO GUN 92kg']] },
    { t: 'cm', code: [['cm', `; ${c.secSpot}`]] },
    { t: 'mv', wp: 0 },
    { t: 'mv', wp: 1 },
    { t: 'io', code: [['sp', '  SPOT[SD=1,P=1,t=1]'], ['cm', ` ; ${c.spot1}`]] },
    { t: 'mv', wp: 2 },
    { t: 'io', code: [['sp', '  SPOT[SD=2,P=1,t=2]'], ['cm', ` ; ${c.spot2}`]] },
    { t: 'mv', wp: 3 },
    { t: 'io', code: [['sp', '  SPOT[SD=1,P=1,t=3]'], ['cm', ` ; ${c.spot3}`]] },
    { t: 'mv', wp: 4 },
    { t: 'io', code: [['sp', '  WAIT RO[2]=ON'], ['cm'], ['cm', `  ; ${c.retract}`]] },
    { t: 'cm', code: [['cm', `; ${c.secPlc}`]] },
    { t: 'mv', wp: 5 },
    { t: 'io', code: [['sp', '  WAIT DI[10]=ON'], ['cm'], ['cm', `  ; ${c.moldOpen}`]] },
    { t: 'mv', wp: 6 },
    { t: 'io', code: [['sp', '  DO[6]=ON'], ['cm'], ['cm', `        ; ${c.gateCut}`]] },
    { t: 'io', code: [['sp', '  WAIT DI[15]=ON'], ['cm'], ['cm', '  ; JIG CLAMP']] },
    { t: 'mv', wp: 7 },
    { t: 'io', code: [['sp', '  WAIT DI[16]=ON'], ['cm'], ['cm', `  ; ${c.finishDone}`]] },
    { t: 'mv', wp: 8 },
    { t: 'mv', wp: 9 },
    { t: 'end', code: [['sp', '[ END ]']] },
  ]
}

export const HOME: Six = [0, 12, -18, 0, 22, 0]

/** 스킬 목록 길이 — TOOL[01..NN] · TOOL/REG 줄에만 쓰인다 */
export const SKILL_COUNT = 20

// 라벨은 copy.ts(io) 에서 k 로 찾는다
export const IO_MAP: IoMapItem[] = [
  { id: 'DO[1]', k: 'do1' },
  { id: 'DO[2]', k: 'do2', r: true },
  { id: 'RO[2]', k: 'ro2' },
  { id: 'DO[5]', k: 'do5' },
  { id: 'DO[6]', k: 'do6', r: true },
  { id: 'DI[10]', k: 'di10' },
  { id: 'DI[15]', k: 'di15' },
  { id: 'DI[16]', k: 'di16' },
  { id: 'DI[1]', k: 'di1' },
  { id: 'DO[8]', k: 'do8' },
]

export const INITIAL_IOST: Record<IoKey, number> = {
  do1: 0,
  do2: 0,
  ro2: 1,
  do5: 0,
  do6: 0,
  di10: 0,
  di15: 0,
  di16: 0,
  di1: 1,
  do8: 0,
}

// 조건 글자는 copy.ts(plc) 에 같은 순서로
export const PLC_SEQ = [
  { s: '01', o: 'M100' },
  { s: '02', o: 'M101' },
  { s: '03', o: 'DO[5]' },
  { s: '04', o: 'DO[6]' },
  { s: '05', o: 'DO[7]' },
  { s: '06', o: 'TIM05' },
  { s: '07', o: 'DO[9]' },
  { s: '08', o: 'M108' },
  { s: '09', o: 'DO[8]' },
  { s: '10', o: 'M110' },
]

export const WP_IO: Array<{ set: Partial<Record<IoKey, number>>; plc: number }> = [
  { set: { ro2: 1 }, plc: 0 },
  { set: { do1: 1, do2: 1, ro2: 0 }, plc: 0 },
  { set: { do1: 1, do2: 1 }, plc: 0 },
  { set: { do1: 1, do2: 1 }, plc: 0 },
  { set: { do1: 0, do2: 0, ro2: 1 }, plc: 1 },
  { set: { di10: 1, do5: 1 }, plc: 2 },
  { set: { do6: 1, do5: 0 }, plc: 3 },
  { set: { di15: 1, do6: 0 }, plc: 6 },
  { set: { di16: 1, do8: 1 }, plc: 8 },
  { set: { do1: 0, do2: 0, do5: 0, do6: 0, di10: 0, di15: 0, di16: 0, do8: 0, ro2: 1 }, plc: 9 },
]

// 로그 글자는 copy.ts(events) 에 같은 순서로
export const BG_EVENTS = [
  'ev-io',
  'ev-io',
  'ev-io',
  'ev-io',
  'ev-io',
  'ev-io',
  'ev-reach',
  'ev-io',
  'ev-io',
  'ev-io',
  'ev-io',
  'ev-reach',
  'ev-io',
  'ev-io',
  'ev-reach',
  'ev-warn',
  'ev-io',
  'ev-reach',
]
