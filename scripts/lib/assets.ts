// 미리 찍어 두는 사진(장면 스틸 · 작업실 미리보기)의 장부 — 찍는 스크립트 · 검사 스크립트 · e2e 가 함께 쓴다.
//
// 장부(src/lib/desk/assets.json)는 사진마다 두 가지를 적는다:
//   - 사진 파일의 해시 → 화면이 ?v= 로 쓴다(다시 찍으면 캐시가 저절로 풀린다. 버전 숫자를 손으로 올리지 않는다)
//   - 스틸이면 찍을 때의 장면 소스 해시 → 소스가 바뀌었는데 다시 안 찍으면 check:assets 가 막는다
// 작업실 미리보기는 찍을 때의 페이지 글자를 tests/fixtures/previews/ 에 남기고, e2e 가 실제 페이지와 대조한다.

import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { SCENES_GALLERY, SKILL_AREAS } from '../../src/components/gallery/data'
import { loaderFor } from '../../src/scenes/loaders'
import { DESK_ZONES, type ZoneId } from '../../src/lib/desk/zones'
import { PREVIEW_FRAMES, STACK_SHOT, type ShotId } from '../../src/lib/desk/previews'
import type { AssetManifest } from '../../src/lib/desk/assets'

/** 저장소 뿌리 — npm 스크립트 · playwright 모두 뿌리에서 돈다(import.meta 는 playwright 의 CJS 변환에서 못 쓴다) */
export const ROOT = process.cwd()
if (!existsSync(join(ROOT, 'package.json'))) throw new Error(`저장소 뿌리에서 실행하세요 (지금: ${ROOT})`)
const MANIFEST_PATH = join(ROOT, 'src/lib/desk/assets.json')
export const STILLS_DIR = join(ROOT, 'public/stills')
export const PREVIEWS_DIR = join(ROOT, 'public/previews')
export const PREVIEW_TEXT_DIR = join(ROOT, 'tests/fixtures/previews')

const short = (h: ReturnType<typeof createHash>) => h.digest('hex').slice(0, 10)

export const fileHash = (path: string) => short(createHash('sha1').update(readFileSync(path)))

function walk(dir: string): string[] {
  return readdirSync(dir)
    .flatMap((n) => {
      const p = join(dir, n)
      return statSync(p).isDirectory() ? walk(p) : [p]
    })
    .sort()
}

/** 장면 소스(src/scenes/<key>/ 전부) 해시 — 경로와 내용을 함께 */
export function sceneSourceHash(key: string): string {
  // 역량 시뮬레이션은 화면과 그리기 함수를 공유한다.
  const dir = join(ROOT, 'src/scenes', key.startsWith('x-lab-') ? 'skill-lab' : key)
  const h = createHash('sha1')
  for (const f of walk(dir)) h.update(relative(dir, f)).update('\0').update(readFileSync(f)).update('\0')
  return short(h)
}

/** 스틸을 찍을 장면 — 장면 보드 + 스킬 영역 카드 전부(같은 장면은 한 번), 장면이 있는 것만 */
export const STILL_KEYS: string[] = [...SCENES_GALLERY, ...SKILL_AREAS.flatMap((a) => a.skills)]
  .map((c) => c.file.replace(/\.html$/, ''))
  .filter((k, i, all) => all.indexOf(k) === i && loaderFor(k))

/** 작업실 미리보기 — 영역 다섯 + 전체 이력서 더미의 맨 위 장 */
export const PREVIEW_TARGETS: { id: ShotId; href: string; w: number; h: number }[] = [
  ...DESK_ZONES.map((z) => ({ id: z.id as ShotId, href: z.href, ...PREVIEW_FRAMES[z.id as ZoneId] })),
  { id: STACK_SHOT.id, href: STACK_SHOT.href, w: STACK_SHOT.w, h: STACK_SHOT.h },
]

export function readManifest(): AssetManifest {
  if (!existsSync(MANIFEST_PATH)) return { stills: {}, previews: {} }
  return JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) as AssetManifest
}

/** 키 순서를 고정해 쓴다(diff 가 찍은 것만 보이게) */
export function writeManifest(m: AssetManifest) {
  const sort = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)))
  writeFileSync(MANIFEST_PATH, JSON.stringify({ stills: sort(m.stills), previews: sort(m.previews), opening: m.opening }, null, 2) + '\n')
}

export const previewTextPath = (id: ShotId, locale: string) => join(PREVIEW_TEXT_DIR, `${id}.${locale}.txt`)

// 방을 짓는 코드와 재질, 오프닝 카메라·조명·심도. 런타임 UI와 생성된 좌표는 입력에서 뺀다.
export function openingSourceHash(): string {
  const workspace = join(ROOT, 'src/components/workspace')
  const inputs = [
    ...walk(join(workspace, 'room')).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')),
    ...walk(join(ROOT, 'public/textures')),
    ...['camera', 'capture', 'constants', 'dof', 'index', 'lighting'].map((name) => join(workspace, 'engine', name + '.ts')),
    join(workspace, 'theme.ts'),
    join(ROOT, 'src/lib/desk/opening.ts'),
    join(ROOT, 'scripts/capture-coffee-opening.ts'),
  ]
  const h = createHash('sha1')
  for (const f of inputs) h.update(relative(ROOT, f).replaceAll('\\', '/')).update('\0').update(readFileSync(f)).update('\0')
  return short(h)
}
