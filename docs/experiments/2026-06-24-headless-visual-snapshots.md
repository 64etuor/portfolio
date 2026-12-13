# 헤드리스 시각 회귀 스냅숏(toHaveScreenshot)

- 날짜: 2026-06-24 · 영역: test · 판정: **rejected**
- 한 줄 결과: 헤드리스 Chromium(GPU 없음)으로 찍으면 `/` · `/resume` · `/s/<scene>` 이 모두 바이트 동일한 빈 프레임(~31 KB, md5 같음)이라 베이스라인이 거짓 통과한다.

## 질문 · 가설
`tests/visual.spec.ts` 의 `toHaveScreenshot` 베이스라인을 커밋해 두면 씬 · postFX 변경의 시각 회귀를 잡을 수 있다고 봤다.

## 변경
- 큐레이션 씬 시각 회귀 베이스라인 커밋(`976b46c`) → `48bcfb8` 로 되돌림

## 측정 방법
- 기본 Playwright 헤드리스 Chromium, `--update-snapshots` 후 PNG md5 비교. networkidle + 1.5 s 대기도 시도.

## 결과
서로 다른 라우트의 스냅숏 md5 가 모두 같았다 — 페인트 전 빈 화면을 찍은 것.

## 판정
rejected — 베이스라인을 커밋하지 않는다.

## 왜 효과가 없었나
화면 대부분이 canvas · WebGL 이고, GPU 없는 헤드리스에선 그려지지 않는다.

## 다시 시도해도 되는 조건
실제 GPU 인자(`--enable-gpu --use-angle=metal --ignore-gpu-blocklist`)나 SwiftShader 로 띄워 캔버스가 그려지는지 먼저 확인한 뒤. 지금은 `scripts/bench/stills.mjs` + `diff.mjs` 가 그 역할을 한다(영역 상자로 시계 칸 같은 늘 바뀌는 곳을 가려 본다).

## 관련
- `tests/visual.spec.ts`, 커밋 `48bcfb8`
- [`../perf/README.md`](../perf/README.md) — 환경별 함정
