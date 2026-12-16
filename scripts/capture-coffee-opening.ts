// 작업실(홈)의 첫 화면 「커피 오프닝」의 그림 층을 엔진에서 그대로 찍는다.
//   PREVIEW_BASE=http://localhost:3000 npm run gen:coffee-opening
//
// 홈을 실제 GPU 로 그린다(헤드리스 크로미움 --use-angle=metal — 소프트웨어 렌더는 그림자 · 빛이 달라진다). ?opening-capture 로 열면
// 엔진이 클로즈업 자세(src/lib/desk/opening.ts 의 칸별 구도 · 심도)에 선 채 프레임을 멈추고 window.__deskOpening 손잡이를 단다.
// 그 손잡이로 같은 자리에서 층을 하나씩 그려 캔버스를 읽는다 — 그래서 첫 화면이 다 차오른 모습과 3D 캔버스의 첫 프레임이 같다.
//
// 낮 · 밤 × 화면 비율 칸(wide 16:10 · hd 16:9 · tall 폰 세로)마다:
//   <theme>.<bucket>.plate.webp   빈 잔 — 심도까지 건 방 한 장(배경 판, 불투명)
//   <theme>.<bucket>.liquid.webp  커피 수면만(알파) — 가득 높이에서 찍고, 화면에선 transform 으로 빈 높이에서 가득 높이로 올린다
//   <theme>.<bucket>.lip.webp     머그 둘레만(알파, 입구 안쪽은 뚫림) — 수면이 낮을 때 입구 앞 벽 밖으로 비어져 나온 수면을 가린다
//   <theme>.<bucket>.steam.webm   김(VP9 알파) · .steam.mov(HEVC 알파 — 사파리). 실제 김 셰이더를 한 바퀴 이어지게(끝 1초를 처음에 섞어) 찍는다
// 그리고 층의 자리(칸 화면에 대한 %) · 빈 높이의 transform · 김의 시각을 src/lib/desk/opening-geometry.ts 에 쓴다.
// 결과: public/room/opening/*
//
// 방(작업실 3D) · 머그 · 김 · 클로즈업 구도 · 심도를 바꾸면 다시 찍는다.

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileHash, openingSourceHash, readManifest, writeManifest } from './lib/assets'
import sharp from 'sharp'
import { chromium, type Page } from '@playwright/test'
import { THEME_PERIOD_KEY, THEME_STORAGE_KEY, seoulPhase, type ThemeId } from '../src/lib/desk/theme-boot'
import { COFFEE_LEVEL, OPENING_BUCKETS, type OpeningBucket } from '../src/lib/desk/opening'

const base = (process.env.PREVIEW_BASE ?? 'http://localhost:3000').replace(/\/$/, '')
const OUT = join(process.cwd(), 'public', 'room', 'opening')
const GEO = join(process.cwd(), 'src', 'lib', 'desk', 'opening-geometry.ts')
const THEMES: ThemeId[] = ['light', 'dark']
const BUCKETS = Object.keys(OPENING_BUCKETS) as OpeningBucket[]
/** 저장 폭(px) — 배경 판. 커피 · 둘레는 같은 배율로 */
const OUT_W: Record<OpeningBucket, number> = { wide: 1600, hd: 1920, tall: 750 }
/** 김 영상 — 초당 장 수 · 한 바퀴(초) · 이음 섞기(초) · 찍은 화소에 대한 배율 · 김의 시작 시각(엔진의 uT) */
const STEAM = { fps: 24, loop: 4, blend: 1, scale: { wide: 0.45, hd: 0.45, tall: 0.42 } as Record<OpeningBucket, number>, t0: 20 }

type Geometry = { vw: number; vh: number; zoom: number; rim: number[][]; levels: { h: number; pts: number[][] }[]; steam: number[][] }
type Raw = { data: Buffer; width: number; height: number }

const png = (url: string) => Buffer.from(url.split(',')[1], 'base64')
const raw = async (buf: Buffer): Promise<Raw> => {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}
const bboxOf = (pts: number[][]) => {
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
}
/** 알파가 문턱을 넘는 화소의 상자 */
function alphaBox(r: Raw, th = 2) {
  let x0 = r.width
  let y0 = r.height
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < r.height; y++)
    for (let x = 0; x < r.width; x++)
      if (r.data[(y * r.width + x) * 4 + 3] > th) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  return { x0, y0, x1: x1 + 1, y1: y1 + 1 }
}
const pct = (v: number, of: number) => +((v / of) * 100).toFixed(4)

/** crisp = 심도 없이 — 커피 수면은 초점 띠 안이라 심도를 걸어도 같고, 걸면 빈 둘레에 흐림의 알파가 번져 무거워진다 */
async function render(page: Page, what: string, t?: number, crisp = false) {
  return png(
    await page.evaluate(
      ([w, t, s]) =>
        (window as unknown as { __deskOpening: { render(w: string, t?: number, s?: boolean): string } }).__deskOpening.render(w as string, t as number | undefined, s as boolean),
      [what, t, crisp] as const,
    ),
  )
}

interface BucketGeo {
  liquid: { x: number; y: number; w: number; h: number; ox: number; oy: number; empty: { tx: number; ty: number; sx: number; sy: number } }
  lip: { x: number; y: number; w: number; h: number }
  steam: { x: number; y: number; w: number; h: number }
}

async function main() {
  const src = openingSourceHash()
  mkdirSync(OUT, { recursive: true })
  const tmp = mkdtempSync(join(tmpdir(), 'pf-opening-'))
  const browser = await chromium.launch({ args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] })
  const geometry = {} as Record<OpeningBucket, BucketGeo>
  /** 김을 잘라 낼 상자(장치 화소) — 칸마다 낮(짙은 김)에서 정하고 밤도 같은 상자로(층 자리가 하나다) */
  const steamBoxes = {} as Record<OpeningBucket, { x0: number; y0: number; x1: number; y1: number }>
  try {
    for (const bucket of BUCKETS) {
      const B = OPENING_BUCKETS[bucket]
      for (const theme of THEMES) {
        const page = await browser.newPage({ viewport: { width: B.w, height: B.h }, deviceScaleFactor: B.dpr })
        await page.addInitScript(
          ([k, v, pk, pid]) => {
            localStorage.setItem(k, v)
            localStorage.setItem(pk, pid)
          },
          [THEME_STORAGE_KEY, theme, THEME_PERIOD_KEY, seoulPhase().id] as const,
        )
        // 첫 장면은 맑은 하늘 — 날씨는 방이 선 뒤에 스민다
        await page.goto(`${base}/?weather=clear&opening-capture`, { waitUntil: 'load' })
        await page.waitForFunction(() => !!(window as unknown as { __deskOpening?: unknown }).__deskOpening, null, { timeout: 120_000 })
        const g: Geometry = await page.evaluate(([e, f]) => (window as unknown as { __deskOpening: { geometry(l: number[]): Geometry } }).__deskOpening.geometry([e, f]), [
          COFFEE_LEVEL.empty,
          COFFEE_LEVEL.full,
        ] as const)
        if (Math.abs(g.zoom - 1) > 1e-6) throw new Error(`기준 화면인데 확대가 걸렸다: ${bucket} zoom=${g.zoom}`)

        const empty = await raw(await render(page, 'empty'))
        const full = await raw(await render(page, 'full'))
        const coffee = await raw(await render(page, 'coffee', undefined, true))
        const W = empty.width
        const H = empty.height
        const k = W / g.vw // 장치 화소 / CSS px
        const scale = OUT_W[bucket] / W
        const tag = `${theme}.${bucket}`

        // ── 배경 판(빈 잔) ──
        await sharp(empty.data, { raw: { width: W, height: H, channels: 4 } })
          .removeAlpha()
          .resize(OUT_W[bucket])
          .webp({ quality: 74, effort: 6, smartSubsample: true })
          .toFile(join(OUT, `${tag}.plate.webp`))

        // ── 커피 수면(가득) ──
        const lb = alphaBox(coffee)
        const pad = 3
        const L = { x0: Math.max(0, lb.x0 - pad), y0: Math.max(0, lb.y0 - pad), x1: Math.min(W, lb.x1 + pad), y1: Math.min(H, lb.y1 + pad) }
        const lw = L.x1 - L.x0
        const lh = L.y1 - L.y0
        await sharp(coffee.data, { raw: { width: W, height: H, channels: 4 } })
          .extract({ left: L.x0, top: L.y0, width: lw, height: lh })
          .resize(Math.round(lw * scale))
          .webp({ quality: 82, alphaQuality: 100, effort: 6 })
          .toFile(join(OUT, `${tag}.liquid.webp`))
        // 빈 높이 → 가득 높이: 투영한 수면 타원의 가운데 · 크기 비(장치 화소)
        const ef = bboxOf(g.levels[1].pts.map(([x, y]) => [x * k, y * k]))
        const ee = bboxOf(g.levels[0].pts.map(([x, y]) => [x * k, y * k]))
        const cf = [(ef.x0 + ef.x1) / 2, (ef.y0 + ef.y1) / 2]
        const ce = [(ee.x0 + ee.x1) / 2, (ee.y0 + ee.y1) / 2]
        const sx = (ee.x1 - ee.x0) / (ef.x1 - ef.x0)
        const sy = (ee.y1 - ee.y0) / (ef.y1 - ef.y0)
        const liquid = {
          x: pct(L.x0, W),
          y: pct(L.y0, H),
          w: pct(lw, W),
          h: pct(lh, H),
          // transform-origin = 가득 수면 타원의 가운데(층 상자에 대한 %)
          ox: pct(cf[0] - L.x0, lw),
          oy: pct(cf[1] - L.y0, lh),
          empty: { tx: pct(ce[0] - cf[0], lw), ty: pct(ce[1] - cf[1], lh), sx: +sx.toFixed(5), sy: +sy.toFixed(5) },
        }

        // ── 머그 둘레(입구 안쪽은 뚫림) — 빈 높이의 수면이 닿는 데까지 덮는다 ──
        const emptyBox = {
          x0: cf[0] + (L.x0 - cf[0]) * sx + (ce[0] - cf[0]),
          y0: cf[1] + (L.y0 - cf[1]) * sy + (ce[1] - cf[1]),
          x1: cf[0] + (L.x1 - cf[0]) * sx + (ce[0] - cf[0]),
          y1: cf[1] + (L.y1 - cf[1]) * sy + (ce[1] - cf[1]),
        }
        const P = {
          x0: Math.max(0, Math.floor(Math.min(L.x0, emptyBox.x0)) - 4),
          y0: Math.max(0, Math.floor(Math.min(L.y0, emptyBox.y0)) - 4),
          x1: Math.min(W, Math.ceil(Math.max(L.x1, emptyBox.x1)) + 4),
          y1: Math.min(H, Math.ceil(Math.max(L.y1, emptyBox.y1)) + 4),
        }
        const pw = P.x1 - P.x0
        const ph = P.y1 - P.y0
        const poly = g.rim.map(([x, y]) => `${(x * k - P.x0).toFixed(2)},${(y * k - P.y0).toFixed(2)}`).join(' ')
        const hole = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${ph}"><polygon points="${poly}" fill="#fff"/></svg>`))
          .ensureAlpha()
          .extractChannel(3)
          .raw()
          .toBuffer()
        const lip = Buffer.alloc(pw * ph * 4)
        for (let y = 0; y < ph; y++)
          for (let x = 0; x < pw; x++) {
            const s = ((y + P.y0) * W + x + P.x0) * 4
            const d = (y * pw + x) * 4
            lip[d] = empty.data[s]
            lip[d + 1] = empty.data[s + 1]
            lip[d + 2] = empty.data[s + 2]
            lip[d + 3] = 255 - hole[y * pw + x]
          }
        await sharp(lip, { raw: { width: pw, height: ph, channels: 4 } })
          .resize(Math.round(pw * scale))
          .webp({ quality: 82, alphaQuality: 100, effort: 6 })
          .toFile(join(OUT, `${tag}.lip.webp`))

        // 점검: 가득 높이의 겹침(판 + 수면 + 둘레)이 엔진의 가득 한 장과 같은가(머그 둘레 상자 안 평균 차, 0–255)
        let diff = 0
        let n = 0
        for (let y = P.y0; y < P.y1; y++)
          for (let x = P.x0; x < P.x1; x++) {
            const i = (y * W + x) * 4
            const inL = x >= L.x0 && x < L.x1 && y >= L.y0 && y < L.y1
            const la = inL ? coffee.data[i + 3] / 255 : 0
            const ha = 1 - hole[(y - P.y0) * pw + (x - P.x0)] / 255
            for (let c = 0; c < 3; c++) {
              const under = empty.data[i + c] * (1 - la) + coffee.data[i + c] * la
              const v = empty.data[i + c] * ha + under * (1 - ha)
              diff += Math.abs(v - full.data[i + c])
              n++
            }
          }

        // ── 김 — 한 바퀴 + 이음 섞기만큼 찍고, 끝을 처음에 섞어 이어지게 ──
        const nLoop = STEAM.fps * STEAM.loop
        const nBlend = STEAM.fps * STEAM.blend
        const frames: Raw[] = []
        for (let i = 0; i < nLoop + nBlend; i++) frames.push(await raw(await render(page, 'steam', STEAM.t0 + i / STEAM.fps)))
        const sb = { x0: W, y0: H, x1: 0, y1: 0 }
        for (let i = 0; i < frames.length; i += 6) {
          const b = alphaBox(frames[i], 8)
          sb.x0 = Math.min(sb.x0, b.x0)
          sb.y0 = Math.min(sb.y0, b.y0)
          sb.x1 = Math.max(sb.x1, b.x1)
          sb.y1 = Math.max(sb.y1, b.y1)
        }
        const ss = STEAM.scale[bucket]
        const even = (v: number) => Math.max(2, Math.round(v / 2) * 2)
        const S = (steamBoxes[bucket] ??= { x0: Math.max(0, sb.x0 - 6), y0: Math.max(0, sb.y0 - 6), x1: Math.min(W, sb.x1 + 6), y1: Math.min(H, sb.y1 + 6) })
        const sw = S.x1 - S.x0
        const sh = S.y1 - S.y0
        const vw = even(sw * ss)
        const vh = even(sh * ss)
        const fdir = join(tmp, `${tag}.steam`)
        mkdirSync(fdir, { recursive: true })
        for (let i = 0; i < nLoop; i++) {
          let buf = frames[i].data
          if (i < nBlend) {
            // 앞 nBlend 장은 「한 바퀴 뒤의 같은 자리」와 섞는다 — 마지막 장 다음이 곧 nLoop 번째 장이라 끝 → 처음이 이어진다
            const a = frames[i].data
            const b = frames[nLoop + i].data
            const w = (i + 0.5) / nBlend
            buf = Buffer.alloc(a.length)
            for (let j = 0; j < a.length; j += 4) {
              // 알파를 곱한 값으로 섞는다(김의 색 · 짙기가 함께)
              const aa = a[j + 3] / 255
              const ba = b[j + 3] / 255
              const oa = aa * w + ba * (1 - w)
              buf[j + 3] = Math.round(oa * 255)
              for (let c = 0; c < 3; c++) buf[j + c] = oa > 0 ? Math.round((a[j + c] * aa * w + b[j + c] * ba * (1 - w)) / oa) : 0
            }
          }
          await sharp(buf, { raw: { width: W, height: H, channels: 4 } })
            .extract({ left: S.x0, top: S.y0, width: sw, height: sh })
            .resize(vw, vh)
            .png()
            .toFile(join(fdir, `${String(i).padStart(4, '0')}.png`))
        }
        const seq = join(fdir, '%04d.png')
        execFileSync('ffmpeg', [
          '-y',
          '-loglevel',
          'error',
          '-framerate',
          String(STEAM.fps),
          '-i',
          seq,
          '-c:v',
          'libvpx-vp9',
          '-pix_fmt',
          'yuva420p',
          '-b:v',
          '0',
          '-crf',
          '46',
          '-deadline',
          'good',
          '-cpu-used',
          '1',
          '-row-mt',
          '1',
          '-auto-alt-ref',
          '0',
          '-an',
          join(OUT, `${tag}.steam.webm`),
        ])
        execFileSync('ffmpeg', [
          '-y',
          '-loglevel',
          'error',
          '-framerate',
          String(STEAM.fps),
          '-i',
          seq,
          '-c:v',
          'hevc_videotoolbox',
          '-alpha_quality',
          '0.5',
          '-b:v',
          '220k',
          '-allow_sw',
          '1',
          '-tag:v',
          'hvc1',
          '-pix_fmt',
          'bgra',
          '-an',
          join(OUT, `${tag}.steam.mov`),
        ])
        const steam = { x: pct(S.x0, W), y: pct(S.y0, H), w: pct(sw, W), h: pct(sh, H) }

        const prev = geometry[bucket]
        if (prev && JSON.stringify(prev.liquid) !== JSON.stringify(liquid))
          console.warn(`! ${bucket}: 낮 · 밤의 수면 자리가 다르다(${JSON.stringify(prev.liquid)} ≠ ${JSON.stringify(liquid)})`)
        geometry[bucket] = prev ?? { liquid, lip: { x: pct(P.x0, W), y: pct(P.y0, H), w: pct(pw, W), h: pct(ph, H) }, steam }
        console.log(`✓ ${tag} — 가득 겹침 오차 ${(diff / n).toFixed(2)}/255, 김 ${vw}×${vh}`)
        await page.close()
      }
    }
  } finally {
    await browser.close()
    rmSync(tmp, { recursive: true, force: true })
  }

  writeFileSync(
    GEO,
    `// scripts/capture-coffee-opening.ts 가 쓴다 — 손으로 고치지 않는다(npm run gen:coffee-opening).
// 첫 화면(커피 오프닝)의 층 자리 — 칸 화면에 대한 %. liquid.empty = 빈 높이의 transform(translate % · scale), ox/oy = transform-origin(%)
export const OPENING_GEOMETRY = ${JSON.stringify(geometry, null, 2)} as const

/** 김 영상 — 시작 시각(엔진 김의 uT) · 한 바퀴 · 이음 섞기(초) */
export const OPENING_STEAM = ${JSON.stringify({ t0: STEAM.t0, loop: STEAM.loop, blend: STEAM.blend })} as const
`,
  )
  if (src !== openingSourceHash()) throw new Error('촬영 중 작업실 소스가 바뀌었습니다. 다시 촬영하세요.')
  const files: Record<string, string> = { 'opening-geometry.ts': fileHash(GEO) }
  let total = 0
  for (const f of readdirSync(OUT).sort()) {
    files[f] = fileHash(join(OUT, f))
    const size = statSync(join(OUT, f)).size
    total += size
    console.log(`  ${f.padEnd(28)} ${(size / 1024).toFixed(1)} KB`)
  }
  writeManifest({ ...readManifest(), opening: { src, files } })
  console.log(`→ ${OUT} (${(total / 1024).toFixed(0)} KB 전체)`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
