# 실험 기록

해 본 것은 효과가 있든 없든 여기에 한 파일씩 남긴다. 다음 사람(사람 · 에이전트)이 같은 길을 다시 걷지 않게 하는 것이 목적이다.

## 규칙

각 줄은 리뷰에서 예/아니오로 확인할 수 있다.

1. **새 최적화 · 구조 변경을 시작하기 전에 이 폴더를 먼저 검색한다.** `grep -ril '<키워드>' docs/experiments` — 같은 시도가 있으면 그 기록의 "다시 시도해도 되는 조건" 이 지금 충족되는지부터 적는다.
2. **효과 없음도 기록한다.** 판정이 rejected · inconclusive 여도 파일을 쓴다. 브랜치를 버리기 전에 쓴다.
3. **측정 없이 "개선" · "빨라짐" 이라 쓰지 않는다.** 커밋 메시지 · PR · 이 기록 모두. 측정이 없으면 "기대" 로 쓴다.
4. **성능 주장은 같은 세션에서 기준과 변경을 번갈아 ≥3회 잰다.** 숫자는 중앙값과 [최소–최대] 범위로 쓴다. `scripts/bench/ab.mjs` 가 이 순서와 표를 만든다.
5. **범위가 겹치면 "차이 없음" 이다.** 범위가 겹치는데 중앙값만 낫다고 채택하지 않는다.
6. **환경을 적는다** — GPU(실제 Metal / SwiftShader), 뷰포트 · dpr, CPU 감속, 네트워크, dev / prod 빌드, 기준 커밋. 환경별 함정은 [`../perf/README.md`](../perf/README.md).
7. **화면이 바뀌는 변경은 시각 확인을 적는다** — 실제 GPU 스틸 · 프레임 캡처(`scripts/bench/stills.mjs` · `frames.mjs`) 또는 사람 눈. 헤드리스 무GPU 스크린숏은 근거가 아니다.
8. **기록이 생기면 아래 색인에 한 줄을 더한다.** 날짜 내림차순.

## 파일

- 이름: `YYYY-MM-DD-<slug>.md` — 날짜는 측정을 끝낸 날(판정한 날), slug 는 영어 소문자 · 하이픈.
- 한 파일 = 한 질문. 여러 아이디어를 분석만으로 기각했으면 한 파일에 묶어도 된다(각 항목에 이유).
- 숫자는 원자료가 남은 곳(브랜치 · 커밋 · 출력 파일)을 함께 적는다. `/tmp` 경로는 사라지므로 근거로 쓰지 않는다.

## 판정

| 값 | 뜻 |
|---|---|
| adopted | 측정으로 이득이 확인되어 main 에 들어갔다 |
| partial | 일부 지표만 나아졌거나 일부 조각만 들어갔다 |
| rejected | 이득이 없거나(범위 겹침) 비용(복잡도 · 화면 손상)이 이득보다 크다. 분석만으로 기각한 것 포함 |
| inconclusive | 측정이 모자라 판단하지 못했다 — 무엇을 재면 되는지 적는다 |

## 템플릿

```markdown
# <제목 — 무엇을 해 봤나>

- 날짜: YYYY-MM-DD · 영역: <desk | scenes | film | build | css | test …> · 판정: <adopted | partial | rejected | inconclusive>
- 한 줄 결과: <숫자 하나를 담은 한 문장>

## 질문 · 가설
<무엇이 느리거나 나쁘다고 봤고, 무엇을 바꾸면 얼마나 나아질 거라 봤나>

## 변경
- 브랜치 · 커밋: `<branch>` `<첫커밋>^..<끝커밋>` (`A..B` 는 A 를 빼므로 `^`; 머지됐으면 PR 번호)
- 범위 · 줄 수: <N files, +A/−D> · <건드린 모듈>

## 측정 방법
- 환경: <기기 · GPU(Metal / SwiftShader) · 브라우저 · dev/prod 빌드>
- 하네스: `scripts/bench/<script>.mjs <args>` (또는 수동 절차)
- 조건: <뷰포트 · dpr · CPU 감속 · 네트워크 · 테마 · 쿼리>
- 반복: <n 회> · 번갈아 측정: <예 / 아니오 — 아니오면 이유>
- 기준: <main 커밋>
- 원자료: <브랜치 · 커밋 · bench-out 경로>

## 결과
| 지표 | 기준 중앙값 [범위] | 변경 중앙값 [범위] |
|---|---|---|
| | | |

시각 확인: <스틸 · 프레임 캡처 · 사람 눈 / 해당 없음>

## 판정
<판정과 한두 문장 근거>

## 왜 효과가 없었나 / 있었나
<병목이 실제로 어디였나 — 프로파일 · 계수로 확인한 것과 추정을 구분>

## 다시 시도해도 되는 조건
<무엇이 바뀌면(엔진 버전 · 기기 · 병목 · 요구) 다시 해 볼 가치가 있나>

## 남은 가치
<떼어내 쓸 수 있는 조각 · 이미 떼어낸 곳>

## 관련
<커밋 · PR · 브랜치 · 문서 링크>
```

## 색인

| 날짜 | 제목 | 영역 | 판정 | 한 줄 결과 |
|---|---|---|---|---|
| 2026-12-25 | [책상 위 구긴 종이 뭉치 — 절차적 공 · 빌보드 · 천 시뮬레이션 · 받은 모형](2026-12-25-crumpled-paper.md) | desk | partial | 절차적 변위 셋 · 그림 빌보드는 종이로 안 읽혀 기각, 천 시뮬레이션은 공 하나 197–286 ms 라 보류, 받은 모형의 점 자리(8.9 KB)를 구워 채택 |
| 2026-12-25 | [창 밖 풍경을 창으로 보이는 칸만 굽고 디테일 더하기](2026-12-25-city-view-crop.md) | desk | adopted | 창 밖 굽기 첫 호출 43.0 [42.6–45.1] → 21.7 [19.7–23.1] ms(CPU 4× 111.0 → 48.5 ms), 밀도 4 → 6 px/cm · 건물 · 창 · 불빛 디테일을 더한 채로 |
| 2026-12-25 | [작업실로 돌아올 때 방을 다시 짓지 않기](2026-12-25-desk-return-park.md) | desk | partial | 이력서 → 작업실 release 764 [755–782] → 84 [80–84] ms(CPU 4× 1987 → 281 ms) — 멈춰 둔 엔진을 다시 붙인다. 첫 방문 CPU 4× ready 3470 → 3164.5 ms. WASM · 워커 굽기는 기각 |
| 2026-12-25 | [페이지 화면을 물건에 태워 돌아오기 · 커피가 잔 벽을 비추게](2026-12-25-return-ride-coffee-mirror.md) | desk | adopted | 걷히는 동안 rAF · GPU 합성 34 ms 초과 0 → 0, 대기 범위 겹침. 정지 층이 움직이는 방 위에 남던 구간 제거, 큰 층의 backdrop-filter 가 GPU 를 84–322 ms 멈춘 것을 찾아 뺌 |
| 2026-12-19 | [시화 카메라 왕복](2026-12-19-poem-flight.md) | desk | adopted | 도착 후 원문 표시, 왕복 중 34ms 초과 횟수 1 [0–1] → 1 [0–1] |
| 2026-12-19 | [여행 시화와 커피 수면](2026-12-19-travel-coffee.md) | desk | adopted | 수면 반사와 물결, 시화 확대 추가. 두 화면 크기의 부팅 측정 범위 겹침 |
| 2026-12-19 | [무무 덱 노브 인스턴싱](2026-12-19-mumu-dial.md) | desk | adopted | 캣 측면 그리기 명령 136 [136–136]회 → 65 [65–65]회 |
| 2026-12-19 | [무무 덱 캣과 카탈로그 전환](2026-12-19-mumu-cat.md) | desk | adopted | 카탈로그 렌더러 공유, 공용 장면 모듈 4개를 묶어 기존 크기 검사 통과 |
| 2026-12-16 | [도면 카탈로그의 WebGL 컨텍스트 수명](2026-12-16-catalog-context.md) | desk | adopted | 제품 전환과 재열기에 같은 캔버스를 쓰고 작업실과 카탈로그의 강제 손실 복구를 검사 |
| 2026-12-16 | [머그 위치와 오프닝 구도](2026-12-16-mug-framing.md) | desk | adopted | 책상에 벌집 속컵 추가, 머그와 시점을 옮겨 정리대를 오프닝 밖에 배치 |
| 2026-12-16 | [정리대와 커피 오프닝](2026-12-16-organizer-opening.md) | desk | adopted | 6개 구도 재촬영, 작업실 소스와 오프닝 파일 해시 검사 추가 |
| 2026-12-16 | [스킬 투영기 표시 방식](2026-12-16-skill-projection.md) | skills · build | adopted | 좁은 화면의 숨겨진 하위 요소 105개 → 0개, 넓히면 카드 7개 유지 |
| 2026-12-16 | [도면 카탈로그와 작업실 P1S](2026-12-16-drawing-catalog.md) | desk | adopted | STL 3개를 조립 자세로 복원하고 분해도 번호에서 각 부품을 선택 |
| 2026-12-14 | [실제 LP 녹음과 피아노](2026-12-14-vinyl-recordings.md) | desk · audio | partial | 실제 LP 녹음으로 교체하고 바늘 착지음을 두 반음 낮춤. 비 · 흐림은 새 곡으로, 6곡 모두 다시 마스터링 |
| 2026-12-14 | [날씨별 턴테이블과 바늘 도입음](2026-12-14-weather-turntable.md) | desk · audio | adopted | 서울 날씨 6종을 연속 전환해도 바늘 도입음은 처음 한 번만 재생 |
| 2026-12-14 | [부팅 중 언어 전환과 3D 키 판](2026-12-14-desk-content.md) | desk | adopted | 모바일 크기에서 영어 전환 후 EN으로 남던 3D 키가 HTML과 함께 KO로 바뀐다 |
| 2026-12-14 | [Workspace 분리와 첫 화면 확인](2026-12-14-workspace-split.md) | desk · test | adopted | 서버 HTML 7곳 일치(빌드 ID · 해시 제외), three.js 캔버스 대기 후 E2E 75개 통과 |
| 2026-12-14 | [Tailwind 빼기](2026-12-14-tailwind-removal.md) | css · build | adopted | preflight 만 reset.css 로 옮김 — 52페이지 계산 스타일 차이 0(포트 · 동치 표기 제외), 라우트 CSS gzip −1.3~1.7 KB. PostCSS 설정은 `plugins: []` 로 남겨야 Next 기본이 안 돈다 |
| 2026-12-14 | [셸 디자인 토큰을 한 곳에서](2026-12-14-design-token-single-source.md) | css · build | partial | tokens.ts 정본 · 생성 · CI 게이트 채택(계산값 195개 차이 0), stylelint color-no-hex 는 날 색 89개가 거의 의도된 값이라 기각 → 재정의 가드로 |
| 2026-12-14 | [작업실에 드는 길을 한 규칙으로](2026-12-14-desk-entry-rule.md) | desk | adopted | 뒤로 · 앞으로 가기에서만 커피 오프닝이 다시 떴다 — welcome · return · revisit 으로 정리해 탭마다 첫 방문에만, 새로 고침은 첫 프레임부터 덮개 |
| 2026-12-13 | [국기 천을 동역학(PBD)으로](2026-12-13-flag-cloth-pbd.md) | desk | partial | 부팅 중 늘어뜨리기는 폰 4x full 2894→3126 ms 라 구워 실음(차이 사라짐), 프레임 걸음은 1/60 s × 반복 6 · 최대 2 로 줄여 기준과 p50 0.2 ms 차 |
| 2026-12-13 | [렌더 파이프라인 재구성](2026-12-13-render-pipeline-restructure.md) | desk · scenes · film | rejected | +2137/−1195 줄인데 데스크톱 ready 1207→1225 ms 등 전 지표가 범위 겹침이거나 나빠짐(필름 HTML 최악 프레임 57→74 ms) |
| 2026-12-12 | [부팅 셰이더 링크 줄이기](2026-12-12-boot-shader-links.md) | desk | partial | SwiftShader에서 링크 91→62, long task 합 ~28→~5 s 였지만 data-ready 는 ~25.8→~26.3 s 로 그대로 |
| 2026-12-12 | [커피 오프닝의 소프트웨어 GPU 지연 추적](2026-12-12-coffee-opening-software-gpu.md) | desk | partial | 단일 원인 없음 — 합성기 애니메이션 전체가 원인. lean 모드로 ~30→~29.4 s(기준 26.3), LCP 31→1.5 s |
| 2026-12-12 | [Bruno Simon 포트폴리오 분해](2026-12-12-bruno-simon-teardown.md) | desk | inconclusive | 같은 하네스로 그쪽 ~22.9 s vs 우리 ~26 s — 비결은 가림 · 싼 셰이딩. KTX2 · 전체 굽기는 기각, 저사양 단계는 결정 대기 |
| 2026-12-12 | [분석만으로 기각한 렌더 아이디어](2026-12-12-render-ideas-rejected-by-analysis.md) | desk · scenes | rejected | DPR 낮추기 · transmission 일괄 교체 · checkShaderErrors · WebGPU · OffscreenCanvas · 셰이더 바이너리 캐시 — 구현 전 기각 |
| 2026-06-24 | [WebGL 후처리(postFX)](2026-06-24-webgl-postfx.md) | scenes | rejected | 11씬 CRT 후처리 — 씬 고유 룩과 겹치고 밝은 씬을 씻어내 롤백(−449줄) |
| 2026-06-24 | [헤드리스 시각 회귀 스냅숏](2026-06-24-headless-visual-snapshots.md) | test | rejected | 전 라우트가 바이트 동일 빈 프레임(md5 같음) — 베이스라인이 거짓 통과 |
| 2026-06-21 | [씬 CSS 공유 · route group 분리](2026-06-21-scene-css-sharing.md) | css · build | rejected | @keyframes 모듈 간 공유 불가, (scene) route group 으로도 636 KB 씬 CSS 가 루트에 남음 — 둘 다 되돌림 |
| 2026-06-21 | [Spline 히어로 지연 로드](2026-06-21-lazy-spline-hero.md) | landing | adopted | 운영 Lighthouse 홈 54→92 (LCP 3.2→1.0 s, TBT 530→40 ms) |
