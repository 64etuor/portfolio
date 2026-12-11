// 작업실(홈)의 첫 화면 사진 — 3D 가 데워지는 동안 깔아 두는 자리 사진(포스터)을 찍는다.
//   PREVIEW_BASE=http://localhost:3217 npm run gen:room-poster
//
// 홈을 GPU 로 그려 3D 가 서는 첫 장면(방이 다 선 그 순간, 판이 들어오기 전)을 캔버스에서 바로 읽는다
// — 낮 · 밤 × 16:10 · 16:9 · 세로(폰). 화면에서는 선명하게 깔고, 3D 가 서면 같은 장면이 위로 스민다(Workspace.module.css .poster).
// 결과: public/room/poster.<light|dark>.<wide|hd|tall>.webp
//
// 방(작업실 3D)의 생김새를 바꾸면 다시 찍는다.

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { THEME_PERIOD_KEY, THEME_STORAGE_KEY, seoulPhase, type ThemeId } from '../src/lib/desk/theme-boot'

const base = (process.env.PREVIEW_BASE ?? 'http://localhost:3000').replace(/\/$/, '')
const OUT = join(process.cwd(), 'public', 'room')
const THEMES: ThemeId[] = ['light', 'dark']
/** 찍는 화면 크기 · 저장 폭 — 가로는 데스크톱, 세로는 폰 */
const SHAPES = [
  { id: 'wide', width: 1600, height: 1000, scale: 1, out: 1600 },
  { id: 'hd', width: 1920, height: 1080, scale: 1, out: 1920 },
  { id: 'tall', width: 430, height: 932, scale: 2, out: 750 },
] as const

async function main() {
  mkdirSync(OUT, { recursive: true })
  const tmp = mkdtempSync(join(tmpdir(), 'pf-room-'))
  // 헤드리스에서도 실제 GPU 로 그린다(소프트웨어 렌더는 그림자 · 빛이 달라진다)
  const browser = await chromium.launch({ args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] })
  try {
    for (const theme of THEMES) {
      for (const s of SHAPES) {
        const page = await browser.newPage({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.scale })
        // 낮 · 밤은 지금 구간 이름과 함께 둬야 고른 값으로 선다(아니면 서울 시각대로)
        await page.addInitScript(
          ([k, v, pk, pid]) => {
            localStorage.setItem(k, v)
            localStorage.setItem(pk, pid)
          },
          [THEME_STORAGE_KEY, theme, THEME_PERIOD_KEY, seoulPhase().id] as const,
        )
        // 첫 사진은 맑은 하늘 — 날씨는 방이 선 뒤에 스민다
        await page.goto(`${base}/?weather=clear`, { waitUntil: 'load' })
        // 개발 서버의 배지 등 캔버스 위에 뜨는 것은 찍지 않는다
        await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
        // 3D 가 서는 그 순간의 첫 장면(다가오기 전 넓은 시점, 판은 아직 숨어 있다)을 찍는다 — 화면에선 이 사진 위로 같은 장면이 스미고 거기서 카메라가 다가간다.
        // 캔버스는 그때 아직 투명도 0 으로 스미는 중이라 화면 대신 그림 버퍼(preserveDrawingBuffer)를 읽는다
        // 문자열로 넘긴다 — tsx 가 함수에 덧붙이는 도우미(__name)는 브라우저에 없다
        const url: string = await page.evaluate(`new Promise((done) => {
          const grab = () => {
            const main = document.querySelector('main')
            const cv = main && main.querySelector('canvas')
            if (main && main.dataset.ready === '1' && cv) return done(cv.toDataURL('image/png'))
            requestAnimationFrame(grab)
          }
          grab()
        })`)
        const png = join(tmp, `${theme}.${s.id}.png`)
        writeFileSync(png, Buffer.from(url.split(',')[1], 'base64'))
        const out = join(OUT, `poster.${theme}.${s.id}.webp`)
        execFileSync('cwebp', ['-quiet', '-q', '78', '-m', '6', '-resize', String(s.out), '0', png, '-o', out])
        console.log(`✓ ${theme} · ${s.id}`)
        await page.close()
      }
    }
  } finally {
    await browser.close()
    rmSync(tmp, { recursive: true, force: true })
  }
  console.log(`→ ${OUT}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
