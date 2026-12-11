// 작업실(홈)의 첫 화면 사진 — 3D 가 데워지는 동안 흐리게 깔아 두는 자리 사진(포스터)을 찍는다.
//   PREVIEW_BASE=http://localhost:3217 npm run gen:room-poster
//
// 홈을 GPU 로 그려 3D 가 서는 첫 장면을 캔버스에서 바로 읽는다 — 낮 · 밤 × 가로(넓은 화면) · 세로(폰).
// 화면에서는 흐리게(blur) 깔고, 3D 가 준비되면 그 위로 초점이 맞듯 선명한 방이 스민다(Workspace.module.css .poster).
// 결과: public/room/poster.<light|dark>.<wide|tall>.webp — 흐리게 쓰니 작게 · 낮은 화질로 충분하다
//
// 방(작업실 3D)의 생김새를 바꾸면 다시 찍는다.

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { THEME_STORAGE_KEY, type ThemeId } from '../src/lib/desk/theme-boot'

const base = (process.env.PREVIEW_BASE ?? 'http://localhost:3000').replace(/\/$/, '')
const OUT = join(process.cwd(), 'public', 'room')
const THEMES: ThemeId[] = ['light', 'dark']
/** 찍는 화면 크기 · 저장 폭 — 가로는 데스크톱, 세로는 폰 */
const SHAPES = [
  { id: 'wide', width: 1600, height: 1000, out: 960 },
  { id: 'tall', width: 430, height: 932, out: 430 },
] as const

async function main() {
  mkdirSync(OUT, { recursive: true })
  const tmp = mkdtempSync(join(tmpdir(), 'pf-room-'))
  // 헤드리스에서도 실제 GPU 로 그린다(소프트웨어 렌더는 그림자 · 빛이 달라진다)
  const browser = await chromium.launch({ args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] })
  try {
    for (const theme of THEMES) {
      for (const s of SHAPES) {
        const page = await browser.newPage({ viewport: { width: s.width, height: s.height } })
        await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [THEME_STORAGE_KEY, theme] as const)
        await page.goto(`${base}/`, { waitUntil: 'load' })
        // 개발 서버의 배지 등 캔버스 위에 뜨는 것은 찍지 않는다
        await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
        // 3D 가 서는 그 순간의 첫 장면(다가오기 전 넓은 시점)을 찍는다 — 화면에선 이 사진 위로 같은 장면이 스미고 거기서 카메라가 다가간다.
        // 캔버스는 그때 아직 투명도 0 으로 스미는 중이라 화면 대신 그림 버퍼(preserveDrawingBuffer)를 읽는다
        // 문자열로 넘긴다 — tsx 가 함수에 덧붙이는 도우미(__name)는 브라우저에 없다
        const url: string = await page.evaluate(`new Promise((done) => {
          const grab = () => {
            const main = document.querySelector('main')
            const cv = main && main.querySelector('canvas')
            if (main && main.dataset.ready === '1' && cv) return requestAnimationFrame(() => done(cv.toDataURL('image/png')))
            requestAnimationFrame(grab)
          }
          grab()
        })`)
        const png = join(tmp, `${theme}.${s.id}.png`)
        writeFileSync(png, Buffer.from(url.split(',')[1], 'base64'))
        const out = join(OUT, `poster.${theme}.${s.id}.webp`)
        execFileSync('cwebp', ['-quiet', '-q', '62', '-m', '6', '-resize', String(s.out), '0', png, '-o', out])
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
