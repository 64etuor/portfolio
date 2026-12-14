# Tailwind 빼기 — 리셋만 옮기고 계산 스타일은 그대로

- 날짜: 2026-12-14 · 영역: css · build · 판정: adopted
- 한 줄 결과: 52페이지 모든 요소의 계산 스타일이 빼기 전과 같았다(차이는 URL 포트 · `background-image: none` 위의 `0px 0px`↔`0% 0%` 뿐). 라우트 CSS 는 gzip 1.3–1.7 KB 줄었고 JS 는 그대로다

## 질문 · 가설
Tailwind v4 는 장면 페이지 머리띠(`ScenePageContent.tsx`) 한 곳의 유틸리티 몇 개와 preflight 리셋만 하고 있었다. 나머지 스타일은 전부 CSS Modules · `globals.css` · 생성된 토큰이다. 빌드 도구 하나(`tailwindcss` · `@tailwindcss/postcss`)와 두 번째 스타일 문법을 들고 있을 이유가 없다고 봤다. 대신 preflight 를 그대로 옮기면 화면은 한 픽셀도 바뀌지 않아야 한다.

## 변경
- 커밋: 이 기록과 같은 커밋 (기준 `fd9ca3a`)
- `src/app/reset.css` — Tailwind v4.3.5 가 이 사이트에 내던 preflight 를 그대로(MIT, `THIRD_PARTY_NOTICES.md`). 층 순서 `@layer theme, base, components, utilities` 도 같게 — 층 안 규칙은 층 밖 규칙에 늘 지므로 리셋이 컴포넌트를 이기는 일이 없다. theme 층에는 preflight 가 읽는 `--default-font-family` · `--default-mono-font-family` · `--font-serif` 만 둔다
- `ScenePageContent.module.css` — 머리띠 유틸리티(flex · px-6 · md:px-10 · text-sm …)를 같은 값으로
- `globals.css` 의 `.sr-only` 에 `clip-path: inset(50%)` — 예전엔 Tailwind 의 같은 이름 유틸리티와 합쳐져 들어가던 속성
- `postcss.config.mjs` 는 `plugins: []` 로 남긴다(아래 함정)
- `next.config.ts` 의 `webpack()` 에서 `postcss.config.mjs` 를 빌드 캐시 의존 파일로(아래 함정)

## 측정 방법
- 환경: MacBook · Chromium(Playwright) · prod 빌드(`next start`) 둘을 동시에 띄움 — 기준 `fd9ca3a`(별도 worktree, 자체 `npm ci`) · 변경
- 하네스: 페이지마다 모든 요소와 `::before` · `::after` 의 `getComputedStyle` 전체를 덤프해 비교(수동 스크립트, 레포 밖). `--tw-*` 와 지운 Tailwind theme 변수는 비교에서 뺐다
- 조건: 셸 10라우트 × 낮 · 밤 + 32장면(낮) = 52페이지, 테마는 `pf-theme` · `pf-theme-at` 을 현재 시간대로 고정하고 `html[data-theme]` 를 확인, 로드 후 6 s 대기
- 반복: 기준 A · 변경 A · 기준 B · 변경 B 번갈아. 기준 A 와 B 가 같은 속성만 센다(장면 애니메이션 잡음 제거)
- 크기: `npm run check:budget` (gzip -9, 결정적이라 반복 불필요)

## 결과
| 지표 | 기준 | 변경 |
|---|---|---|
| 계산 스타일 차이(52페이지) | — | `background-image` 195개: URL 의 포트(3494↔3000)만 다름 · `background-position` 104개: `background-image: none` 인 버튼에서 `0px 0px`→`0% 0%`(그릴 것이 없어 화면 영향 없음) · 그 밖 0 (B 회차의 장면 애니메이션 잡음 제외) |
| CSS gzip `/` | 51.3 KB | 49.6 KB |
| CSS gzip `/projects` | 72.2 KB | 70.5 KB |
| CSS gzip `/skills` | 75.1 KB | 73.4 KB |
| CSS gzip `/s/[scene]` | 44.4 KB | 43.1 KB |
| 전체 JS | 1031.5 KB | 1031.5 KB |
| devDependencies | tailwindcss · @tailwindcss/postcss | 없음 (lockfile −409줄) |

브라우저 범위: 예전엔 Tailwind 가 globals.css 를 Lightning CSS 로 돌려 `color-mix()` 몇 줄에 `@supports` 대체값을 붙였다. 이제 없다. 하지만 CSS Modules 15파일이 이미 대체값 없는 `color-mix()` 80곳을 쓰므로 사이트는 원래 `color-mix` 지원 브라우저(Chrome 111 · Safari 16.2 이상)를 전제한다 — 위 비교도 그 범위(현재 Chromium)의 이야기다.

시각 확인: 스크린숏 대신 위의 계산 스타일 전수 비교. 캔버스 픽셀은 이 CSS 와 무관해 따로 찍지 않았다.

로드 시간은 재지 않았다 — 1–2 KB 차이로 "빨라짐" 을 주장하지 않는다.

## 판정
adopted — 화면 동일, 의존성 둘과 문법 하나가 빠졌다. e2e(axe 포함) · 단위 테스트 · 크기 예산 통과.

## 왜 효과가 없었나 / 있었나
- **함정 1 — PostCSS 설정을 지우면 Next 기본이 돈다.** `postcss.config.mjs` 가 없으면 Next 가 기본 플러그인(`postcss-flexbugs-fixes` · `postcss-preset-env`)을 켜고, preset-env 가 `font-kerning` · `font-variant-numeric` 옆에 옛 브라우저용 `font-feature-settings: "kern"` · `"tnum"` 을 덧붙인다 — 요소 약 9,300개의 계산 스타일이 바뀌었다. 설정 파일이 있으면 그 플러그인 목록이 기본을 대신하므로 `plugins: []` 로 남긴다. Tailwind 를 쓰던 때도 기본은 돌지 않았다(목록에 Tailwind 하나뿐이었다)
- **함정 2 — 빌드 캐시가 PostCSS 설정을 보지 않는다.** `.next/cache` 의 webpack 캐시 키는 `next.config` 를 읽어 낸 값 몇 개(JSON)와 Next 버전뿐이고, 의존 파일에도 `postcss.config` 는 없다. 그래서 함정 1 을 고친 뒤에도 `rm -rf .next` 전까지 옛 결과가 남았다. Vercel 은 배포 사이에 이 캐시를 되살린다. 처음엔 `next.config.ts` 에 표식 주석을 두었는데, 키는 파일 글자가 아니라 읽어 낸 값이라 아무 효과가 없다(리뷰에서 잡힘). 대신 `next.config.ts` 의 `webpack()` 에서 `postcss.config.mjs` 를 `cache.buildDependencies` 에 건다 — 설정을 지웠다 되살리며 캐시를 둔 채 다시 빌드해 확인했다(아래)
- 첫 비교에서 `--font-serif` 폴백이 빠져 있던 것을 잡았다(Tailwind theme 이 내던 값) — reset.css theme 층에 넣었다

## 다시 시도해도 되는 조건
되돌릴(Tailwind 를 다시 넣을) 이유는 유틸리티 위주로 새 화면을 많이 짤 때뿐이다. 그때도 reset.css 와 층 순서가 같으므로 preflight 를 Tailwind 쪽으로 넘기고 reset.css 를 지우면 된다.

## 남은 가치
- 계산 스타일 전수 비교는 CSS 구조 변경(리셋 · 층 · 빌드 도구)을 화면 손상 없이 확인하는 싼 방법이다 — 캔버스 픽셀은 못 보지만 DOM 스타일은 빠짐없이 본다

## 관련
- [셸 디자인 토큰을 한 곳에서](2026-12-14-design-token-single-source.md)
- [씬 CSS 공유 · route group 분리](2026-06-21-scene-css-sharing.md)
