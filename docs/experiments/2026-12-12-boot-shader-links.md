# 부팅 셰이더 링크 줄이기 — 저사양 폰 홈 3D 부팅

- 날짜: 2026-12-12 · 영역: desk · 판정: **partial**
- 한 줄 결과: SwiftShader + CPU 6x 에서 linkProgram 91→62, 준비 뒤 링크 13→0, long task 합 ~28→~5 s. 그러나 data-ready 는 ~25.8→~26.3 s 로 줄지 않았다.

## 질문 · 가설
저사양 폰에서 홈이 15초 넘게 정지 포스터로 보였다. 첫 렌더의 동기 셰이더 링크(91개)가 메인 스레드를 막는 것이 주원인이라 보고, 프로그램 수를 줄이고 준비 전에 미리 지어 두면 준비가 빨라질 것이라 가정했다.

## 변경
- 브랜치 · 커밋: `perf/home-boot` `273a83c^..ce081eb`(9커밋) → PR #17(`feat/coffee-opening` 과 함께 머지, `e1244bd`)
- 주요 조각: 그림자 방식을 처음부터 PCF 로(`273a83c` — r184 가 첫 그림자 굽기 때 PCFSoft→PCF 로 바꾸며 셰이더를 통째로 다시 짓던 것 제거), 그리기 전 셰이더 · 파이프라인 데우기(`3b0c834`), 데우기 중에도 연 캔버스는 그려 두기(`ce081eb`)
- 이미 main 에 있던 것(이 브랜치 밖): 물리 재질 전용 값을 안 쓰는 재질은 MeshStandardMaterial 로(`ffab3ee`, 2026-12-11 — PR #17 이전에 들어감). 기준 91 은 이 커밋이 들어간 main 에서 잰 값이다

## 측정 방법
- 환경: Playwright Chromium, SwiftShader(`--use-angle=swiftshader`), prod 빌드
- 하네스: `scripts/bench/s8-profile.mjs` + `s8-analyze.mjs`, 화면 동일성은 `stills.mjs` + `diff.mjs`
- 조건: 360x740 dpr4 모바일 UA, CPU 6x, Fast 4G(165 ms · 9 Mbps)
- 반복: 기준 · 변경 각 여러 회(정확한 회수 기록 없음) · 번갈아 측정: 아니오(당시 규칙 이전)
- 기준: 작업 전 main

## 결과
| 지표 | 기준 | 변경 |
|---|---|---|
| linkProgram 호출 | 91 | 62 |
| 준비(data-ready) 뒤 링크 | 13 | 0 |
| 메인 스레드 long task 합 | ~28 s | ~5 s |
| data-ready | ~25.8 s | ~26.3 s |
| INVALID_OPERATION 경고 | 0 | 0 |

시각 확인: `stills.mjs` 라이트 · 다크 × 폰 · 데스크 — 시계 칸 말고는 동일.

## 판정
partial — 메인 스레드는 크게 비었고(준비 뒤 입력 응답 · 멈춤 감소) 머지했다. 그러나 목표였던 "준비가 빨라짐" 은 SwiftShader 에선 없다.

## 왜 효과가 없었나 / 있었나
- 소프트웨어 GPU 에선 GPU 파이프라인 생성 자체가 지배한다. 링크를 메인 스레드에서 덜 기다려도 GPU 프로세스가 같은 일을 같은 CPU 에서 한다.
- 의심했던 "PCFSoft 그림자 샘플러 불일치 버그" 는 재현되지 않았다(기준에서도 INVALID_OPERATION 0).
- 실기 정정: 피드백 기기는 Adreno 730 급(태블릿) 이었고 커피 오프닝 브랜치에서 ready 2.6 s · 방 짓기 long task ~1 s. SwiftShader 수치는 최악 경로 지표일 뿐이다.

## 다시 시도해도 되는 조건
- 실제 저사양 GPU 기기(`?boot-debug`, `chrome://inspect`)에서 링크 대기가 병목으로 잡힐 때.
- `KHR_parallel_shader_compile` 이 있는 기기에서 비동기 링크로 바꾸는 실험은 아직 안 했다.

## 남은 가치
머지됨. 프로그램 수 · 준비 뒤 링크 0 은 회귀 감시 지표로 쓴다(`s8-profile.mjs` 의 `linkProgram`, `linksAfterReady`).

## 관련
- PR #17, 커밋 `273a83c`, `3b0c834`, `ce081eb` · 배경 `ffab3ee`(이미 main)
- [커피 오프닝의 소프트웨어 GPU 지연 추적](2026-12-12-coffee-opening-software-gpu.md)
