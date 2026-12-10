export const C = {
  signal: '#36e0a4',
  signalDim: '#1c7a5c',
  amber: '#e6a64b',
  rust: '#d96b5a',
  hueA: '#5aa9e6',
  hueB: '#b07fd6',
  hueC: '#e6cf6a',
  ink2: '#9fb0c4',
  ink3: '#5f7287',
  line: '#1a2330',
  line2: '#232f40',
  bg: '#070b11',
}

export const STAGES = ['spec', 'plan', 'task', 'session', 'handoff'] as const

export const AGENT_DEFS = [
  { g: 'P', name: 'planner', scope: 'autonomy: low · read+plan', status: 'run' },
  { g: 'E', name: 'executor', scope: 'autonomy: scoped · code write', status: 'run' },
  { g: 'C', name: 'codex-runner', scope: 'autonomy: gated · job spawn', status: 'await' },
  { g: 'R', name: 'researcher', scope: 'autonomy: low · insane-search', status: 'run' },
  { g: 'V', name: 'verifier', scope: 'autonomy: read-only · review', status: 'idle' },
] as const

export type AgentStatus = (typeof AGENT_DEFS)[number]['status'] | 'done'

export const STATUS_LABEL: Record<AgentStatus, string> = {
  idle: 'IDLE',
  run: 'RUNNING',
  await: 'AWAITING-PERM',
  done: 'DONE',
}

export const REG_DEFS = [
  { n: 'EventStore', h: 'healthy' },
  { n: 'TickerService', h: 'healthy' },
  { n: 'AutonomyGate', h: 'healthy' },
  { n: 'AttentionLatch', h: 'armed' },
  { n: 'HermesACP', h: 'awaiting' },
  { n: 'GraphRAGIndex', h: 'healthy' },
] as const

export const EV_TYPES = [
  ['emit', 'spec.captured · §0 readiness eval'],
  ['emit', 'plan.proposed · executor draft'],
  ['gate', 'readiness.gate · hold §%s pending'],
  ['emit', 'task.materialized · 3 subtasks'],
  ['ok', 'session.handoff · upcast v%s→v%s'],
  ['tool', 'mcp.insane-search · adaptive fetch'],
  ['emit', 'ticker.tick · heartbeat observe'],
] as const

export const TOOLS = [
  ['tool', 'fs.read · src/store/migrations'],
  ['tool', 'graphrag.query · multi-hop k=4'],
  ['tool', 'vault-lint.py · 48 deterministic checks'],
  ['tool', 'codex.runner · turn advance'],
  ['deny', 'external.write · BLOCKED (envelope)'],
  ['tool', 'AGENTS.md · SSOT resolve (conflict→win)'],
  ['ok', 'changelog · net-zero [A]↔[R] enforced'],
  ['tool', 'run_due_maintenance.py · CADENCE check'],
  ['ok', 'instruction-review.md · append [llm]'],
  ['tool', 'mcp.server · neuro-symbolic eval'],
] as const

export const SEED_EVENTS = [
  ['emit', 'spec.captured · §0 readiness eval'],
  ['ok', 'plan.proposed · executor draft v2'],
  ['gate', 'readiness.gate · release §0→§1'],
  ['emit', 'task.materialized · 3 subtasks'],
  ['ok', 'session.handoff · upcast v7→v8'],
  ['emit', 'ticker.tick · heartbeat observe'],
  ['gate', 'attention.latch · armed'],
] as const

export const SEED_TOOLS = [
  ['tool', 'graphrag.query · multi-hop k=4'],
  ['deny', 'external.write · BLOCKED (envelope)'],
  ['ok', 'decision.ledger · append (non-overwrite)'],
  ['tool', 'wiki.lint · schema bloat check'],
  ['tool', 'codex.runner · turn advance'],
  ['tool', 'mcp.server · neuro-symbolic eval'],
] as const

export const G_LABELS = [
  'LLM Wiki',
  'GraphRAG',
  'Leiden',
  'ticker',
  'envelope',
  'fail-closed',
  'spec',
  'handoff',
  'Decision OS',
  'MCP',
  'Tauri',
  'SQLite',
  'ACP',
  'Codex',
] as const

// changelog · 감사 로그는 볼트 원문(English-only) 그대로
export const NZ_PAIRS = [
  ['add changelog check: ISO-date strict', 'remove stale date-format warning'],
  ['add lint #34 AUTOGEN drift', 'remove duplicate frontmatter rule'],
  ['add tag taxonomy entry', 'remove stale class alias'],
  ['tighten wikilink resolution rule', 'remove duplicate link-check'],
] as const

export const AUDITS = [
  ['llm', 'review rule §frontmatter-7 · unreferenced 5 mo'],
  ['auto', 'dead_notes over threshold · review queued'],
  ['llm', 'net-zero candidate violation · [A]-only commit'],
  ['auto', 'AUTOGEN block drift #34 · appended'],
  ['llm', 'status_aging · propose cadence update'],
  ['auto', 'knowledge_gap · top broken wikilinks ranked'],
] as const

export const SEED_AUDITS = [
  ['auto', 'AUTOGEN block drift #34 · appended'],
  ['llm', 'review rule §frontmatter-7 · unreferenced 5 mo'],
  ['auto', 'dead_notes over threshold · review queued'],
] as const
