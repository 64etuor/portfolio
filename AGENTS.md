# AGENTS.md

이 레포에서 일하는 모든 코딩 에이전트(Claude Code · Codex 등)를 위한 안내.

1. **[`docs/README.md`](docs/README.md) 를 먼저 읽는다** — 어떤 문서가 어디 있고 언제 쓰는지.
2. **최적화 · 구조 변경 전에 [`docs/experiments/`](docs/experiments/README.md) 를 검색한다.** `grep -ril '<키워드>' docs/experiments`. 이미 기각된 시도면 그 기록의 "다시 시도해도 되는 조건" 이 지금 충족되는지 먼저 밝힌다.
3. **해 본 실험은 채택 여부와 상관없이 기록한다** — `docs/experiments/YYYY-MM-DD-<slug>.md`, 템플릿은 `docs/experiments/README.md`. 색인에 한 줄을 더한다.
4. **측정 규칙** ([`docs/perf/README.md`](docs/perf/README.md))
   - 성능 주장은 같은 세션에서 기준과 변경을 번갈아 ≥3회(`scripts/bench/ab.mjs`), 중앙값과 [범위]로 쓴다. 범위가 겹치면 차이 없음.
   - 측정 없이 "개선" · "빨라짐" 이라고 쓰지 않는다(커밋 · PR 포함).
   - 캔버스 화면은 실제 GPU 인자(`--enable-gpu --use-angle=metal --ignore-gpu-blocklist`)나 SwiftShader 로 찍는다. GPU 인자 없는 헤드리스 스크린숏은 빈 프레임이다.
   - e2e 는 이미 뜬 서버를 가리킨다 — `PW_BASE_URL=http://localhost:3000 npm run test:e2e`(없으면 기본 설정이 `:3000` 에 dev 서버를 새로 띄운다).
5. 커밋 메시지는 `git log` 의 한국어 스타일을 따른다.

## 작업실 3D 변경 체크리스트

- [ ] 책상에 보이는 물건은 `room/index.ts`에서 방과 함께 만든다. 비동기 재질은 Kit의 대기·실패·늦은 도착 처리를 거치고, 첫 프레임은 엔진의 준비·워밍업·reveal 경로를 따른다.
- [ ] 고정 메시에는 `batchStatic`을 적용한다. 움직임·클릭 판정·개별 숨김 등 분리가 필요한 부분만 제외하고, 선택 목록과 자원 해제를 확인한다.
- [ ] 방·재질·조명·카메라·심도 변경 뒤에는 최신 코드로 서버를 띄우고 macOS Metal과 ffmpeg 환경에서 `PREVIEW_BASE=http://localhost:3000 npm run gen:coffee-opening`을 실행한다. 실제 포트에 맞춘다. 생성 파일과 장부를 함께 반영한다. 새 렌더링 입력은 `scripts/lib/assets.ts`의 `openingSourceHash`에도 포함한다.
- [ ] `npm run check:assets`와 `npm test`를 실행한다. 새 탭의 첫 방문에서 낮·밤, wide·hd·tall의 머그 주변과 물러나는 첫 프레임을 비교한다. 재방문은 오프닝을 건너뛴다.
