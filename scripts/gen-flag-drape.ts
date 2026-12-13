// 국기 천이 무게만으로 가만히 늘어진 모양을 미리 구해 src/components/workspace/flagDrape.ts 에 싣는다.
// 첫 화면에서 이 계산(걸음 120 · 반복 6)을 하면 폰(CPU 4x)에서 부팅이 ~0.2s 늦어진다 — 그래서 빌드 전에 한 번.
//   npm run gen:flag-drape
// flagCloth.ts 의 치수 · 계산을 바꾸면 다시 돌린다(DRAPE_KEY 가 어긋나면 브라우저가 그 자리에서 구한다).
import { writeFileSync } from 'node:fs'
import { createCloth, DRAPE_KEY, N, SETTLE, type FlagId } from '../src/components/workspace/flagCloth'

/** 자리(cm)를 1/64 cm 정수로 — Int16 에 넉넉히 든다(±512cm) */
const SCALE = 64

const out: Record<FlagId, string> = { ko: '', en: '' }
for (const id of ['ko', 'en'] as FlagId[]) {
  const sim = createCloth()
  sim.resize(id)
  sim.release()
  sim.layFlat()
  sim.settleSteps(SETTLE.steps)
  const a = new Int16Array(N * 3)
  for (let i = 0; i < a.length; i++) a[i] = Math.round(sim.p[i] * SCALE)
  out[id] = Buffer.from(a.buffer).toString('base64')
}

const src = `// 국기 천이 무게만으로 가만히 늘어진 모양 — scripts/gen-flag-drape.ts 가 만든다(손으로 고치지 않는다).
// 자리는 1/${SCALE} cm 정수(Int16, 리틀 엔디언)를 base64 로. 치수 · 계산이 바뀌어 KEY 가 어긋나면 null(브라우저가 구한다).
import { DRAPE_KEY, N, type FlagId } from './flagCloth'

const KEY = '${DRAPE_KEY}'
const DATA: Record<FlagId, string> = {
  ko: '${out.ko}',
  en: '${out.en}',
}

export function bakedDrape(id: FlagId): Float32Array | null {
  if (KEY !== DRAPE_KEY) {
    if (process.env.NODE_ENV !== 'production') console.warn('[flag] flagDrape.ts 가 낡았다 — npm run gen:flag-drape')
    return null
  }
  const bin = atob(DATA[id])
  const u8 = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i)
  const ints = new Int16Array(u8.buffer)
  if (ints.length !== N * 3) return null
  const out = new Float32Array(ints.length)
  for (let i = 0; i < ints.length; i++) out[i] = ints[i] / ${SCALE}
  return out
}
`
writeFileSync(new URL('../src/components/workspace/flagDrape.ts', import.meta.url), src)
console.log(`✓ flagDrape.ts — ${N} 입자 × 2 기, ${((out.ko.length + out.en.length) / 1024) | 0}KB`)
