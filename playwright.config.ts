import { defineConfig, devices } from '@playwright/test'

// 이미 뜬 서버를 쓰려면 PW_BASE_URL 을 준다(예: next start 를 띄워 둔 채 PW_BASE_URL=http://localhost:3000 npm run test:e2e).
// 없으면 :3000 에 dev 서버를 새로 띄운다 — 같은 워크트리에 dev 서버가 돌고 있으면 둘이 .next 를 같이 써서 깨지니 그땐 꼭 PW_BASE_URL 로
const external = process.env.PW_BASE_URL
const baseURL = external ?? 'http://localhost:3000'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // CI 러너는 4코어 — 접근성 훑기(50곳)가 길어 둘로 나눠 돈다
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: external
    ? undefined
    : {
        command: 'npm run dev',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
})
