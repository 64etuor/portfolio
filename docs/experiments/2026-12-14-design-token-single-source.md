# 셸 디자인 토큰을 한 곳에서 — 그리고 stylelint 대신 재정의 가드

- 날짜: 2026-12-14 · 영역: css · build · 판정: partial
- 한 줄 결과: 사용자 정의 속성 195개 계산값이 6페이지 × 낮 · 밤에서 바꾸기 전과 같았다(차이 0). stylelint `color-no-hex` 는 셸 CSS 의 날 색 89개가 거의 다 의도된 값이라 넣지 않았다

## 질문 · 가설
색 · 글 · 움직임 값이 globals.css · desk-tokens.css · Workspace.module.css · theme.ts · motion.ts 에 흩어져 "바꿀 땐 둘 다" 를 손으로 맞추고 있었다. 정본 하나(TS)에서 CSS 를 만들고 TS 도 거기서 읽으면 어긋날 길이 없어진다. Style Dictionary 같은 도구는 토큰 수(≈80)와 출력 한 종류(CSS 변수)에 비해 무겁다고 봤다.

## 변경
- 커밋: `9714cce`(정본 · 생성기 · CI 게이트), 그다음 커밋(재정의 가드 · 이 기록)
- `src/lib/design/tokens.ts` → `scripts/gen-tokens.ts` → `src/app/tokens.css`. `check:tokens` 가 CI 에서 어긋남을 막는다
- 장면(src/scenes)은 고유한 룩이라 범위 밖

## 측정 방법
- 하네스: 바꾸기 전 prod 빌드에서 html · body · [data-screen] · 작업실 범위의 사용자 정의 속성 195개 계산값을 6페이지 × 낮 · 밤으로 덤프, 바꾼 뒤 같은 덤프와 비교(수동 스크립트, 레포 밖)
- 기준: `0710c2f`

## 결과
| 지표 | 기준 | 변경 |
|---|---|---|
| 계산값이 다른 속성(숫자 표기 .24s↔240ms 정규화 뒤) | — | 0 |
| e2e | 24/24 | 24/24 |

시각 확인: 계산값이 같아 화면이 같다고 판단(스크린숏 비교는 하지 않음)

## 판정
정본 · 생성 · CI 게이트는 채택. stylelint `color-no-hex` 는 기각 — 셸 CSS 의 날 색 89개를 하나씩 보니 인쇄용 색, 마스크 알파(#000), 물건 재질(코르크 · 핀 · 폴라로이드 · 홀로 금속), 필름 셸의 검정, var() 폴백이었다. 토큰으로 바꾸면 밤 테마에서 색이 바뀌고, 놔두면 비활성화 주석만 늘어난다.

## 왜 효과가 없었나 / 있었나
실제로 깨지던 것은 "같은 토큰을 여러 곳에서 정의" 였지 날 색 자체가 아니었다. 그래서 `check:tokens` 가 셸 CSS 에서 tokens.css 의 이름을 다시 정의하면 실패하게 했다(예외는 scripts/lib/tokens-css.ts 의 OVERRIDES 에 까닭과 함께, 현재 OnePager 의 --ink 별칭 하나). 의존성 추가 없음.

## 다시 시도해도 되는 조건
- 셸 색이 테마 토큰과 같은 값으로 새로 늘어나기 시작하면 — 그때 `color-no-hex` 를 파일 단위로(desk.css 등 테마를 따르는 곳만) 켠다
- 출력이 CSS 말고도 필요해지면(네이티브 앱 · Figma 변수) Style Dictionary 로 옮길 가치가 생긴다

## 남은 가치
tokens.ts 는 3D 재질(textures.ts · room/*.ts)의 같은 뜻 색도 import 할 수 있다 — 아직 옮기지 않았다.

## 관련
`src/lib/design/tokens.ts` · `scripts/gen-tokens.ts` · `docs/experiments/2026-06-24-webgl-postfx.md`(장면이 범위 밖인 까닭)
