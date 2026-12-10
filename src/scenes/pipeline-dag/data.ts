// pipeline-dag — Notion OS DAG data (글자는 copy.ts)
// Extracted from public/lab/pipeline-dag.html

export interface NodeDef {
  id: string
  kind: 'source' | 'decision' | 'okr' | 'metric' | 'sink' | 'ai'
  col: number
  row: number
  type: 'extract' | 'transform' | 'load' | 'ml' | 'deploy'
  icon: string
  dur: string
  runs: string
  metric?: boolean
  big?: string
  dir?: string
  ml?: boolean
  ach?: [string, string][]
  status?: string
  // layout (populated by layout())
  x: number
  y: number
  w: number
  h: number
  // runtime DOM reference
  el?: HTMLElement
  // 화면 글자 — copy.ts 에서 마운트 때 채운다
  name: string
  sub?: string
  lbl?: string
  kv: string[][]
}

/** 글자를 뺀 노드 정의 — Scene 이 copy 를 얹어 NodeDef 를 만든다 */
export type NodeBase = Omit<NodeDef, 'name' | 'sub' | 'lbl' | 'kv'>

export const NODES: NodeBase[] = [
  // ---- SOURCE : 입력 ----
  { id:'src_meeting', kind:'source', col:0, row:0, type:'extract', icon:'📋', dur:'realtime', runs:'src.meeting.0001', x:0,y:0,w:0,h:0 },
  { id:'src_github', kind:'source', col:0, row:1, type:'extract', icon:'&#128570;', dur:'webhook', runs:'src.github.0002', x:0,y:0,w:0,h:0 },

  // ---- DECISION OS ----
  { id:'dec_ledger', kind:'decision', col:1, row:0, type:'transform', icon:'&#128220;', dur:'88ms', runs:'dec.ledger.v1', x:0,y:0,w:0,h:0 },
  { id:'dec_values', kind:'decision', col:1, row:1, type:'transform', icon:'&#10024;', dur:'static', runs:'dec.values.v1', x:0,y:0,w:0,h:0 },
  { id:'dec_actions', kind:'decision', col:1, row:2, type:'transform', icon:'&#9989;', dur:'sync', runs:'dec.actions.v1', x:0,y:0,w:0,h:0 },

  // ---- AI AUTOMATION ----
  { id:'ai_layer', kind:'ai', col:2, row:0, type:'ml', icon:'&#129504;', dur:'auto', runs:'ai.layer.v2', ml:true, x:0,y:0,w:0,h:0 },

  // ---- EXECUTION ----
  { id:'exec_okr', kind:'okr', col:3, row:0, type:'transform', icon:'&#127919;', dur:'quarterly', runs:'exec.okr.v1', x:0,y:0,w:0,h:0 },
  { id:'exec_backlog', kind:'okr', col:3, row:1, type:'transform', icon:'&#128190;', dur:'sync', runs:'exec.backlog.v1', x:0,y:0,w:0,h:0 },
  { id:'exec_prd', kind:'okr', col:3, row:2, type:'transform', icon:'&#128196;', dur:'living doc', runs:'exec.prd.v1', x:0,y:0,w:0,h:0 },
  { id:'exec_runbook', kind:'okr', col:3, row:3, type:'deploy', icon:'&#9881;', dur:'running', runs:'exec.runbook.v1', status:'running', x:0,y:0,w:0,h:0 },

  // ---- SSOT GOVERNANCE ----
  { id:'gov_dash', kind:'metric', col:2, row:2, metric:true, big:'SSOT', dir:'up', type:'load', dur:'always', runs:'gov.ssot.v1', icon:'&#127963;', x:0,y:0,w:0,h:0 },
  { id:'gov_opdash', kind:'metric', col:2, row:3, metric:true, big:'LIVE', dir:'up', type:'load', dur:'realtime', runs:'gov.opdash.v1', icon:'&#128202;', x:0,y:0,w:0,h:0 },

  // ---- METRICS (output) ----
  { id:'m1', kind:'metric', col:4, row:0, metric:true, big:'100%', dir:'up', type:'load', dur:'8ms', runs:'out.dec', icon:'&#128220;', x:0,y:0,w:0,h:0 },
  { id:'m2', kind:'metric', col:4, row:1, metric:true, big:'<2h', dir:'up', type:'load', dur:'8ms', runs:'out.lag', icon:'&#9889;', x:0,y:0,w:0,h:0 },
  { id:'m3', kind:'metric', col:4, row:2, metric:true, big:'Q+1', dir:'up', type:'load', dur:'8ms', runs:'out.okr', icon:'&#127919;', x:0,y:0,w:0,h:0 },
  { id:'m4', kind:'metric', col:4, row:3, metric:true, big:'3 src', dir:'up', type:'load', dur:'8ms', runs:'out.ssot', icon:'&#127963;', x:0,y:0,w:0,h:0 },
  { id:'m5', kind:'metric', col:4, row:4, metric:true, big:'0', dir:'up', type:'load', dur:'8ms', runs:'out.loss', icon:'&#10003;', x:0,y:0,w:0,h:0 },
  { id:'m6', kind:'metric', col:4, row:5, metric:true, big:'AUTO', dir:'up', type:'load', dur:'8ms', runs:'out.ai', icon:'&#129504;', x:0,y:0,w:0,h:0 },

  // ---- RETROSPECTIVE (sink) ----
  { id:'sink_retro', kind:'sink', col:5, row:2, type:'load', icon:'&#128260;', dur:'sprint', runs:'sink.retro.v1', x:0,y:0,w:0,h:0 },
]

// edges: 위상정렬 순서
export const EDGES: [string, string][] = [
  ['src_meeting','dec_ledger'],
  ['src_meeting','ai_layer'],
  ['src_github','ai_layer'],
  ['src_github','exec_backlog'],
  ['dec_values','dec_ledger'],
  ['dec_values','dec_actions'],
  ['dec_ledger','dec_actions'],
  ['dec_ledger','exec_okr'],
  ['ai_layer','dec_ledger'],
  ['ai_layer','exec_prd'],
  ['ai_layer','gov_dash'],
  ['dec_actions','exec_okr'],
  ['dec_actions','exec_backlog'],
  ['gov_dash','gov_opdash'],
  ['gov_opdash','exec_okr'],
  ['exec_okr','exec_backlog'],
  ['exec_backlog','exec_prd'],
  ['exec_prd','exec_runbook'],
  ['dec_ledger','m1'],
  ['dec_actions','m2'],
  ['exec_okr','m3'],
  ['gov_dash','m4'],
  ['ai_layer','m5'],
  ['ai_layer','m6'],
  ['exec_runbook','sink_retro'],
  ['exec_okr','sink_retro'],
  ['m1','sink_retro'],['m3','sink_retro'],['m5','sink_retro'],
]

const COLX = [80, 370, 700, 1010, 1320, 1650]
const ROWH = 155
const NODE_W = 230
const NODE_MW = 170

export const SCHEMAS = [
  {h:'schema: meeting_record',rows:[['decision_candidate','string'],['action_item','string'],['owner','string'],['ts','datetime']]},
  {h:'schema: decision_entry',rows:[['id','uuid'],['context','text'],['owner','string'],['review_date','date']]},
  {h:'schema: action_item',rows:[['title','string'],['owner','string'],['due','date'],['status','enum']]},
  {h:'schema: okr_entry',rows:[['objective','string'],['key_result','string[]'],['progress','float'],['quarter','string']]},
  {h:'schema: prd_change',rows:[['pr_id','string'],['summary','text'],['affected_spec','string[]'],['ts','datetime']]},
]

export const METRIC_DEFS: Record<string, { base: string; variants: string[] }> = {
  m1: { base:'100%',  variants:['99.7%','100%','100%','99.8%','100%'] },
  m2: { base:'<2h',   variants:['<1.8h','<2h','<2.1h','<1.9h','<2h'] },
  m3: { base:'Q+1',   variants:['Q+1','Q+1','Q+1'] },
  m4: { base:'3 src', variants:['3 src'] },
  m5: { base:'0',     variants:['0','0','0','0'] },
  m6: { base:'AUTO',  variants:['AUTO'] },
}

export function doLayout(nodes: NodeDef[]) {
  const colRows: Record<number, number> = {}
  nodes.forEach(n => { colRows[n.col] = Math.max(colRows[n.col] || 0, n.row + 1) })
  const maxRows = Math.max(...Object.values(colRows))
  nodes.forEach(n => {
    const rows = colRows[n.col]
    const colHeight = rows * ROWH
    const maxHeight = maxRows * ROWH
    const offset = (maxHeight - colHeight) / 2
    n.x = COLX[n.col]
    n.y = 40 + offset + n.row * ROWH
    n.w = n.metric ? NODE_MW : NODE_W
    n.h = n.ml ? 200 : (n.metric ? 96 : 120)
  })
}

export function worldBounds(nodes: NodeDef[]) {
  let maxX = 0, maxY = 0
  nodes.forEach(n => { maxX = Math.max(maxX, n.x + n.w); maxY = Math.max(maxY, n.y + n.h) })
  return { w: maxX + 120, h: maxY + 120 }
}
