# 성능 · 화면 측정

어떻게 재는지, 어떤 환경이 무엇을 속이는지, 지금 기준값이 얼마인지. 실험 기록 규칙은 [`../experiments/README.md`](../experiments/README.md).

## 하네스 — `scripts/bench/`

모두 Playwright(레포의 `@playwright/test`)로 Chromium 을 띄운다. 주소는 인자 또는 `BENCH_URL`(기본 `http://localhost:3491`). 측정 스크립트(`home-boot` · `frame-pacing` · `route-metrics` · `resume-return` · `frames` · `s8-profile`)는 stdout 마지막 줄에 JSON 한 줄을 내서 `ab.mjs` 로 감쌀 수 있다. `s8-analyze` 는 텍스트, `stills` 는 조합마다 JSON 한 줄을 내므로 감싸지 않는다. 각 파일 머리에 사용법이 있다.

| 스크립트 | 무엇을 | GPU |
|---|---|---|
| `ab.mjs` | 기준 · 변경을 번갈아 n 회 돌려 숫자 필드마다 중앙값 [범위] 표 | 하위 스크립트 따름 |
| `home-boot.mjs` | 홈 data-ready · 카메라가 멎은 때(settled) · `desk:full` | 실제 GPU |
| `frame-pacing.mjs` | 홈 rAF 간격 — 34 ms 넘는 프레임 수 · 최악 | 실제 GPU |
| `route-metrics.mjs` | home / film / scenes — long task · 느린 프레임 · WebGL 컨텍스트 · 힙 · 장면 전환 첫 draw | 실제 GPU |
| `frames.mjs` | CDP screencast 로 매 프레임 JPEG(전환 중간 프레임 확인) — `back` 모드는 위 막대 「작업실」로 돌아오는 길(`BACK_PATH` · `BACK_SCROLL`) | 실제 GPU |
| `resume-return.mjs` | 이력서 → 「작업실」 — 누른 뒤 걷히기 시작 · 다 걷힘 · long task · 걷히는 동안의 rAF, `gpu=1` 이면 GPU 합성(`FinishPaintRenderPass`) 최악 · 34 ms 초과 | 실제 GPU |
| `frames-analyze.mjs` | frames 결과의 빈 프레임 · 튐 · 접촉 인화지 | — |
| `s8-profile.mjs` | 저사양 최악 경로 부팅: 링크 · 프로그램 · long task · CPU 프로파일 | SwiftShader |
| `s8-analyze.mjs` | s8-profile 의 CPU 핫스팟 · 자원 타임라인 | — |
| `stills.mjs` | 테마 · 날씨 · 시각을 고정한 스틸(라이트/다크 × 폰/데스크) | SwiftShader(기본) |
| `diff.mjs` | 두 PNG 의 평균 차 · 임계 초과 % · 차이 영역 상자 · 히트맵 | — |

`npm run bench:home -- <url> <label> [w h dpr cpuRate]` 와 `npm run bench:ab -- --base <url> --head <url> -- <script> …` 로도 부른다. 출력 폴더 기본값 `bench-out/` 은 git 에서 무시된다.

## 기준 · 변경을 나란히 띄우기

```bash
# 변경은 지금 워크트리, 기준은 main 을 별도 워크트리에
git worktree add /tmp/wt/base origin/main && ln -s "$PWD/node_modules" /tmp/wt/base/node_modules
(cd /tmp/wt/base && npx next build && npx next start -p 3491) &
npx next build && npx next start -p 3492 &
node scripts/bench/ab.mjs --base http://localhost:3491 --head http://localhost:3492 --runs 3 -- home-boot.mjs {url} {label} 1440 900 1
```

- 성능 판정은 prod 빌드(`next build` + `next start`)로 한다. dev 서버 숫자는 실험 중 방향 확인용으로만.
- 다른 세션의 dev 서버가 도는 워크트리에서 `next build` 하지 않는다(`.next` 를 같이 쓴다). 자기 워크트리를 만든다.
- 포트는 자기 것만 쓰고, 끝나면 자기 프로세스만 끈다.

## 환경과 함정

| 환경 | 쓰는 곳 | 함정 |
|---|---|---|
| 실제 GPU — `--enable-gpu --use-angle=metal --ignore-gpu-blocklist` (헤드리스 가능) | 프레임 간격 · 전환 · 화면 캡처 · 데스크톱/폰 부팅 | 개발 맥(Apple M 시리즈)은 대상 기기보다 훨씬 빠르다. 폰은 `cpuRate 4` 로 CPU 만 늦춘다 — GPU 는 늦출 수 없다 |
| SwiftShader — `--use-angle=swiftshader --enable-unsafe-swiftshader` | GPU 없는 · 저사양 최악 경로, 결정적 스틸 | 셰이더 링크 · 파이프라인 생성을 크게 부풀린다. WebGL 과 화면 합성이 같은 CPU 를 나눠 써서 CSS · 영상 애니메이션이 데우기를 늦춘다. 실기 수치로 옮겨 말하지 않는다 |
| 헤드리스, GPU 인자 없음 | 쓰지 않는다 | 캔버스가 안 그려져 전 라우트가 같은 빈 프레임 — 스크린숏 · 시각 회귀 근거 아님 |
| 실기 | 최종 확인 | 주소에 `?boot-debug` — GPU 이름 · 단계 시각 · long task · 김 영상 프레임 간격을 화면에 띄운다. `chrome://inspect` 로 원격 프로파일. 어느 배포(운영 / 미리보기)를 봤는지 먼저 확인 |

그 밖에:
- **requestVideoFrameCallback 간격은 메인 스레드를 따라간다.** 메인 스레드가 막히면 같이 벌어지므로 합성기 멈춤 지표가 아니다. `presentedFrames` 총수로 본다.
- **rAF 간격(frame-pacing · route-metrics)은 메인 스레드 지표다.** CSS · 영상 끊김은 `frames.mjs` 로 본다.
- **GPU 프로세스의 합성 멈춤은 rAF 에 안 잡힌다.** 큰 층에 `backdrop-filter` 가 있으면, 그 층을 움직일 때마다 GPU 가 다시 흐리느라 `FinishPaintRenderPass` 가 수백 ms 멎는다. 그동안 메인 스레드는 멀쩡하다. 트레이스(`viz` · `gpu` 범주)나 `resume-return.mjs ... gpu=1` 로 본다([기록](../experiments/2026-12-25-return-ride-coffee-mirror.md)).
- **`canvas.width` 는 같은 값을 넣어도 그리기 버퍼를 새로 잡는다.** WebGL 캔버스면 GPU 메인이 `SharedImageStub::OnCreateSharedImage` 에서 수십–수백 ms 멎는다. 이것도 rAF 간격으로만 보이고 long task 는 없다. `renderer.setSize` 는 크기가 바뀔 때만 부른다(`camera.resize`). 트레이스는 `viz` · `gpu` · `devtools.timeline` 범주로 뜬다([기록](../experiments/2026-12-25-desk-return-park.md)).
- **돌아오는 길은 멈춰 둔 엔진을 다시 붙인다.** 이력서 → 작업실을 잴 때 홈에서 SPA 로 넘어가야(`router.push`) 그 길을 잰다. `/film` · `/s/*` 를 거치거나 새로 고치면 새로 짓는 길이다(`parked.ts`).
- **e2e 는 이미 뜬 서버를 가리킨다.** 기본 `playwright.config.ts` 는 `:3000` 에 `next dev` 를 새로 띄운다 — 같은 워크트리에 dev 서버가 돌고 있으면 둘이 `.next` 를 같이 써서 깨진다. `PW_BASE_URL=http://localhost:3000 npm run test:e2e` 처럼 이미 뜬 서버를 준다(그러면 서버를 띄우지 않는다). 시각 스냅숏 테스트(`visual.spec.ts`)는 헤드리스 빈 프레임이라 지웠다([기록](../experiments/2026-06-24-headless-visual-snapshots.md)).
- **시계 칸은 늘 다르다.** 스틸 비교는 `diff.mjs` 의 영역 상자로 시계 밖이 같은지 본다.
- **CPU 감속은 메인 스레드만 늦춘다.** GPU 프로세스 · 합성기는 그대로다.

## 현재 기준값

main `e1244bd`, Apple M4 Pro, 실제 GPU(Metal), 2026-12-13 번갈아 측정. 홈 ready 두 줄만 규칙(≥3회, 중앙값 [범위])을 채운 값이고, 나머지는 2–3회에서 읽은 참고값이다(n 은 각 줄). 출처: [렌더 파이프라인 재구성](../experiments/2026-12-13-render-pipeline-restructure.md).

| 지표 | 값 | n |
|---|---|---|
| 홈 데스크톱 1440x900 ready | 1207 ms [1194–1233] | 4 |
| 홈 폰 360x740 dpr3 CPU 4x ready | 2614 ms [2500–2623] | 4 |
| 홈 폰 settled | ~5679 ms(중앙값만) | 4 · 참고값 |
| 홈 첫 10 s, 34 ms 넘는 프레임(`route-metrics.mjs home` 의 10 s 창, `gt34`) | 2 | 4 · 참고값(범위 미기록) |
| 필름 3D CPU 4x, 34 ms 넘는 프레임 | 10–11(회차별 값) | 2–3 · 참고값 |
| 필름 HTML 최악 프레임 | 57 ms | 2–3 · 참고값 |
| 장면 전환 → 첫 프레임 | ~459 ms | 2–3 · 참고값 |
| WebGL 컨텍스트(측정 경로) | 2 | 2–3 |

저사양 최악 경로(SwiftShader, 360x740 dpr4, CPU 6x, Fast 4G), 2026-12-12 — 출처: [부팅 셰이더 링크](../experiments/2026-12-12-boot-shader-links.md) · [커피 오프닝](../experiments/2026-12-12-coffee-opening-software-gpu.md).

| 지표 | 값 |
|---|---|
| data-ready | ~29.4 s(오프닝 lean 모드 포함, 오프닝 없이 ~26.3 s) |
| LCP | ~1.5 s |
| linkProgram / 준비 뒤 링크 | 62 / 0 |
| 메인 스레드 long task 합 | ~5 s |

실기(태블릿급 Adreno 730, `?boot-debug`): ready 2.6 s, 잔 가득 참 3.1 s, 방 짓기 long task ~1 s.

Lighthouse 성능(데스크톱 프리셋): 로컬 prod 빌드(`next build` + `next start`) 홈 95 · /film 99, 운영 사이트 홈 92(Spline 지연 로드 뒤 — [기록](../experiments/2026-06-21-lazy-spline-hero.md)). 두 값은 환경이 달라 서로 비교하지 않는다. dev 서버 Lighthouse 는 의미 없다.

기준값을 바꾸는 변경을 머지하면 이 표를 같은 PR 에서 고친다.
