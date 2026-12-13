# 커피 오프닝의 소프트웨어 GPU 지연 추적

- 날짜: 2026-12-12 · 영역: desk · 판정: **partial**
- 한 줄 결과: 층을 하나씩 꺼 봐도 단일 원인은 없었다 — GPU 가 없으면 합성기 애니메이션 전체가 WebGL 데우기와 CPU 를 나눠 쓴다. lean 모드로 data-ready ~30→~29.4 s(오프닝 전 26.3 s), LCP 31→1.5 s.

## 질문 · 가설
커피 오프닝(머그 클로즈업 → 잔이 차오름 → 3D 로 스밈)을 넣자 SwiftShader 에서 data-ready 가 ~26.2→~30 s 로 늘었다. 오프닝의 어느 층(CSS 애니메이션 · backdrop-filter · 김 영상 · DOF 흐림 · 전체 화면 덮개 · 브랜드/메뉴 층)이 원인인지 찾고 그것만 빼면 된다고 봤다.

## 변경
- 브랜치 · 커밋: `feat/coffee-opening` `48dd332^..3ccb396`(`--first-parent` — 중간에 main 을 한 번 merge 했다) → PR #17
- 채택한 것: 소프트웨어 렌더러 감지(`src/components/workspace/engine/index.ts` 의 `software` · `onSoftware`, `39c8db9`) 시 lean 모드 — 김 영상 정지, 붓기를 단계식으로, DOF 끔

## 측정 방법
- 환경: Playwright Chromium, SwiftShader, prod 빌드
- 하네스: `scripts/bench/s8-profile.mjs`(당시 `/tmp/s8bench/bench.mjs`)
- 조건: 360x740 dpr4, CPU 6x, Fast 4G
- 반복: 층마다 끄고 켜기를 각각 재측정(회수 기록 없음) · 번갈아 측정: 아니오
- 기준: 오프닝 없는 `perf/home-boot`(data-ready ~26.2–26.3 s)

## 결과
| 조건 | data-ready |
|---|---|
| 오프닝 없음 | ~26.2–26.3 s |
| 오프닝 전부 | ~30 s |
| CSS 애니메이션 · backdrop-filter · 영상 · DOF · 덮개 · 브랜드/메뉴 를 하나씩 끔 | 어느 하나로도 기준까지 돌아오지 않음 |
| lean 모드(최종) | ~29.4 s, LCP 31 s → 1.5 s |

실제 GPU(Metal)에선 영향 없음.

## 판정
partial — 원인은 찾았고 lean 모드는 들어갔지만 SwiftShader 지연(+3 s)은 남았다. LCP 는 오프닝 첫 화면 덕에 크게 당겨졌다.

## 왜 효과가 없었나
GPU 가 없으면 Chrome 은 WebGL 과 화면 합성을 같은 CPU(GPU 프로세스)에서 한다. 어떤 층이든 매 프레임 합성을 요구하면 데우기가 느려지므로, 층 하나를 끄는 것으로는 풀리지 않는다. "로딩 중 움직임은 합성기로만" 이라는 원칙은 실제 GPU 에서만 공짜다.

## 다시 시도해도 되는 조건
- 소프트웨어 경로에서 움직임을 더 줄여도 된다는 결정(예: 붓기 정지 화면)이 나면 남은 ~3 s 를 다시 잴 가치가 있다.
- 실기 저사양 GPU 에서 합성 비용이 문제로 잡힐 때.

## 남은 가치
- `onSoftware` 훅 — 다른 무거운 연출도 같은 신호로 가볍게 만들 수 있다.
- `?boot-debug`(`6cf3ad4`) — 실기에서 GPU · 단계 시각 · long task · 김 영상 프레임 간격을 화면에 띄운다. 주의: requestVideoFrameCallback 간격은 메인 스레드가 막히면 같이 벌어지므로 합성기 멈춤 지표가 아니다(`presentedFrames` 총수로 본다).

## 관련
- PR #17, 커밋 `39c8db9`, `6cf3ad4`
- [부팅 셰이더 링크 줄이기](2026-12-12-boot-shader-links.md)
