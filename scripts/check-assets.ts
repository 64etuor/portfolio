// 미리 찍어 둔 사진이 지금 코드와 맞는지 검사한다 — 어긋나면 실패(CI 차단).
//   npm run check:assets
//
// 1. 장면 스틸: 카드가 있는 장면마다 ko · en 사진과 장부 항목이 있고, 찍을 때의 장면 소스 해시가 지금과 같다.
//    소스가 바뀌었는데 다시 안 찍었으면 → STILL_STALE=1 npm run gen:stills
// 2. 작업실 미리보기: 영역 × 낮 · 밤 × ko · en 사진과 지문이 있고 장부 해시가 파일과 같다.
//    (페이지 글자가 바뀌었는지는 e2e tests/desk-previews.spec.ts 가 실제 페이지와 대조한다)
// 3. 주인 없는 사진(지운 장면 · 영역의 남은 파일)과 없는 장면을 가리키는 설정이 없다.
// 4. 작업실 첫 화면(커피 오프닝): 낮 · 밤 × 화면 비율 칸마다 층(판 · 수면 · 둘레 · 김 영상)과 그 자리(opening-geometry.ts)가 있고, 남는 파일이 없다.
//    머그 · 방 · 구도를 바꿨으면 → npm run gen:coffee-opening

import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { STILL_FREEZE_T, STILL_SETTLE_MS, stillFile } from '../src/lib/desk/stills'
import { previewFile } from '../src/lib/desk/previews'
import { OPENING_BUCKETS, openingFile, type OpeningBucket } from '../src/lib/desk/opening'
import { OPENING_GEOMETRY } from '../src/lib/desk/opening-geometry'
import { PREVIEWS_DIR, PREVIEW_TARGETS, PREVIEW_TEXT_DIR, STILLS_DIR, STILL_KEYS, fileHash, openingSourceHash, previewTextPath, readManifest, sceneSourceHash } from './lib/assets'

const errors: string[] = []
const m = readManifest()

// 1. 스틸
const stale: string[] = []
for (const key of STILL_KEYS) {
  const entry = m.stills[key]
  if (!entry) {
    errors.push(`스틸 장부에 없음: ${key}`)
    stale.push(key)
    continue
  }
  if (entry.src !== sceneSourceHash(key)) stale.push(key)
  for (const locale of ['ko', 'en'] as const) {
    const f = join(STILLS_DIR, stillFile(key, locale))
    if (!existsSync(f)) errors.push(`스틸 파일 없음: ${f}`)
    else if (fileHash(f) !== entry[locale]) errors.push(`스틸 파일이 장부와 다름(찍고 장부를 안 썼거나 손으로 바꿈): ${stillFile(key, locale)}`)
  }
}
if (stale.length) errors.push(`장면 소스가 스틸을 찍은 뒤 바뀜 → STILL_ONLY=${stale.join(',')} npm run gen:stills`)
for (const k of Object.keys(m.stills)) if (!STILL_KEYS.includes(k)) errors.push(`스틸 장부에 카드 없는 장면: ${k}`)
for (const f of readdirSync(STILLS_DIR)) {
  const key = f.replace(/\.(ko|en)\.webp$/, '')
  if (!STILL_KEYS.includes(key)) errors.push(`주인 없는 스틸 파일: public/stills/${f}`)
}
for (const k of [...Object.keys(STILL_FREEZE_T), ...Object.keys(STILL_SETTLE_MS)])
  if (k !== 'default' && !STILL_KEYS.includes(k)) errors.push(`stills.ts 설정에 카드 없는 장면: ${k}`)

// 2. 미리보기
const expected = new Set<string>()
for (const t of PREVIEW_TARGETS)
  for (const locale of ['ko', 'en'] as const) {
    if (t.id !== 'computer' && !existsSync(previewTextPath(t.id, locale))) errors.push(`미리보기 지문 없음: ${t.id}.${locale} → PREVIEW_ONLY=${t.id} npm run gen:previews`)
    if (t.id !== 'computer') expected.add(`${t.id}.${locale}.txt`)
    for (const theme of ['light', 'dark'] as const) {
      for (const q of ['hi', 'lo'] as const) {
        const name = previewFile(t.id, theme, locale, q)
        expected.add(name)
        if (!existsSync(join(PREVIEWS_DIR, name))) errors.push(`미리보기 파일 없음: ${name}`)
      }
      const hi = join(PREVIEWS_DIR, previewFile(t.id, theme, locale, 'hi'))
      const want = m.previews[`${t.id}.${theme}.${locale}`]
      if (existsSync(hi) && fileHash(hi) !== want) errors.push(`미리보기 파일이 장부와 다름: ${previewFile(t.id, theme, locale, 'hi')}`)
    }
  }
for (const f of readdirSync(PREVIEWS_DIR)) if (!f.startsWith('.') && !expected.has(f)) errors.push(`주인 없는 미리보기 파일: public/previews/${f}`)
if (existsSync(PREVIEW_TEXT_DIR)) for (const f of readdirSync(PREVIEW_TEXT_DIR)) if (!expected.has(f)) errors.push(`주인 없는 지문: tests/fixtures/previews/${f}`)

// 4. 첫 화면
if (m.opening?.src !== openingSourceHash()) errors.push('첫 화면 촬영 이후 작업실 소스가 바뀌었거나 촬영 기록이 없음 → npm run gen:coffee-opening')
function checkOpeningFile(path: string, name: string) {
  if (!existsSync(path)) errors.push(`첫 화면 파일 없음: ${name} → npm run gen:coffee-opening`)
  else if (fileHash(path) !== m.opening?.files[name]) errors.push(`첫 화면 파일이 장부와 다름: ${name} → npm run gen:coffee-opening`)
}
checkOpeningFile('src/lib/desk/opening-geometry.ts', 'opening-geometry.ts')
const PUBLIC_DIR = join(process.cwd(), 'public')
const openingWant = new Set<string>()
for (const b of Object.keys(OPENING_BUCKETS) as OpeningBucket[]) {
  if (!(b in OPENING_GEOMETRY)) errors.push(`첫 화면 자리 없음: ${b} → npm run gen:coffee-opening`)
  for (const theme of ['light', 'dark'] as const)
    for (const layer of ['plate', 'liquid', 'lip', 'steam.webm', 'steam.mov'] as const) {
      const f = openingFile(theme, b, layer).split('?')[0]
      openingWant.add(f.split('/').pop()!)
      checkOpeningFile(join(PUBLIC_DIR, f), f.split('/').pop()!)
    }
}
const openingDir = join(PUBLIC_DIR, 'room', 'opening')
if (existsSync(openingDir)) for (const f of readdirSync(openingDir)) if (!openingWant.has(f)) errors.push(`주인 없는 첫 화면 파일: public/room/opening/${f}`)

if (errors.length) {
  console.error(`✗ 미리 찍은 사진이 코드와 어긋남 (${errors.length})\n` + errors.map((e) => `  - ${e}`).join('\n'))
  process.exit(1)
}
console.log(`✓ 스틸 ${STILL_KEYS.length}장면 · 미리보기 ${PREVIEW_TARGETS.length}곳 · 첫 화면 ${openingWant.size}파일 — 장부와 소스가 맞다`)
