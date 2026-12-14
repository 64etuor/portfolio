import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// 단위 테스트 — 브라우저 없이 도는 순수 로직(규칙 · 수학 · 생성기). 화면 · 경로는 tests/(Playwright e2e)가 맡는다.
// 기본 환경은 node, DOM 이 필요한 파일만 첫 줄에 `// @vitest-environment happy-dom`.
export default defineConfig({
  resolve: {
    alias: {
      '@/': fileURLToPath(new URL('./src/', import.meta.url)),
      '@content/': fileURLToPath(new URL('./content/', import.meta.url)),
    },
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'content/**/*.test.ts'],
    environment: 'node',
    restoreMocks: true,
    unstubGlobals: true,
  },
})
