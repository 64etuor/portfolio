// 벤치 하네스 공용 — 브라우저 실행 인자 · 기기 프로필 · 테마 고정 · 인자 읽기.
// 규칙과 환경 차이는 docs/perf/README.md 에 있다.
import { chromium } from '@playwright/test'

// 실제 GPU(macOS Metal). 헤드리스여도 이 인자가 있어야 캔버스가 그려진다 — 없으면 빈 프레임.
export const GPU_ARGS = ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist']
// 소프트웨어 GPU(SwiftShader) — GPU 없는 기기의 최악 경로. 셰이더 링크 · 파이프라인 비용이 부풀려진다.
export const SWIFTSHADER_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl']

/** BENCH_GPU=swiftshader 면 SwiftShader, 아니면 실제 GPU. HEADED=1 이면 창을 띄운다. */
export function launch(gpu = process.env.BENCH_GPU || 'metal') {
  const args = gpu === 'swiftshader' ? SWIFTSHADER_ARGS : GPU_ARGS
  return chromium.launch({ headless: !process.env.HEADED, args })
}

export const S8_UA = 'Mozilla/5.0 (Linux; Android 9; SM-G950F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36'
export const DEVICES = {
  desk: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 360, height: 740 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  s8: { viewport: { width: 360, height: 740 }, deviceScaleFactor: 4, isMobile: true, hasTouch: true, userAgent: S8_UA },
}

/** 기준 URL — 인자 > BENCH_URL > http://localhost:3491. 끝의 / 는 뗀다. */
export function baseUrl(arg) {
  return (arg || process.env.BENCH_URL || 'http://localhost:3491').replace(/\/$/, '')
}

/** src/lib/desk/theme-boot.ts 의 seoulPhase() 와 같은 닫힌 함수 — 테마를 고정해 찍을 때 쓴다. */
export function seoulPhase() {
  const R = [464, 443, 406, 361, 326, 311, 324, 350, 376, 403, 432, 458]
  const S = [1059, 1090, 1118, 1145, 1171, 1194, 1192, 1164, 1120, 1077, 1044, 1035]
  const now = Date.now() + 324e5
  const d = new Date(now)
  const m = d.getUTCMonth()
  const n = d.getUTCHours() * 60 + d.getUTCMinutes()
  const day = n >= R[m] && n < S[m]
  const e = new Date(day || n >= S[m] ? now : now - 432e5)
  return { theme: day ? 'light' : 'dark', id: (day ? 'd' : 'n') + (e.getUTCFullYear() * 1e4 + (e.getUTCMonth() + 1) * 100 + e.getUTCDate()) }
}

/** 컨텍스트의 테마를 light | dark 로 고정한다(로컬 저장소에 사용자가 고른 것처럼 넣는다). */
export async function pinTheme(ctx, theme) {
  await ctx.addInitScript(
    ([t, id]) => {
      try {
        localStorage.setItem('pf-theme', t)
        localStorage.setItem('pf-theme-at', id)
      } catch {}
    },
    [theme, seoulPhase().id],
  )
}

export async function throttleCpu(ctx, page, rate) {
  if (!(rate > 1)) return null
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
  return cdp
}

export const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  const k = s.length >> 1
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2
}
