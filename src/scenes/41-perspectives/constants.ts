import type { RGB } from '../_host/color'
import { PALETTE_WARM, PALETTE_DIM } from '../_host/palette'
import { fractHash } from '../_host/random'
import type { Screen } from './types'

export const WARM: RGB = PALETTE_WARM
export const WARMB: RGB = [243, 193, 132]
export const COLD: RGB = [110, 168, 255]
export const COLDB: RGB = [207, 224, 255]
export const COLDD: RGB = [35, 70, 127]
export const DIM: RGB = PALETTE_DIM



export const FIELD: Screen[] = [
  { file: 'x-weld-doe.html', tag: 'ULTRASONIC' },
  { file: 'weld-thermal.html', tag: 'Nd:YAG' },
  { file: 'robot-pendant.html', tag: 'SPOT' },
  { file: 'gcode-printer.html', tag: 'AM' },
  { file: 'x-vision-reverse.html', tag: 'VISION' },
]
export const DEV: Screen[] = [
  { file: 'pid-scheme.html', tag: 'P&ID' },
  { file: 'db-architecture.html', tag: 'SCHEMA' },
  { file: 'ide-coding.html', tag: 'EDITOR' },
  { file: 'agent-governance.html', tag: 'GOVERN' },
  { file: 'decision-os.html', tag: 'DECISION' },
]

export const SYSTOK = [
  'SELECT *',
  'JOIN … ON',
  'schema',
  'git commit',
  'PR #',
  'branch',
  'merge',
  'API',
  '{ json }',
  'endpoint',
  'migration',
  'deploy',
  'CI / CD',
  'PRIMARY KEY',
  'FK →',
  'git push',
]
export const CODE_TOK = [
  'const system = compose(',
  '  pipeline, schema,',
  '  contract, resolver',
  ')',
  '',
  'function resolve(node){',
  '  return graph.walk(node)',
  '}',
  '',
  'class Service extends Core {}',
  '',
  'api ⟶ model ⟶ store',
]

export const CYCLE = 22.0
export const BLUR_MAX = 6
export const BLUR_STEP = 0.5
export const NB = Math.round(BLUR_MAX / BLUR_STEP) + 1
export const hsh = fractHash
