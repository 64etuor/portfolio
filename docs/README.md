# docs

이 레포의 설계 · 계획 · 실험 · 측정 문서. 사람과 코딩 에이전트(Claude Code · Codex) 모두 이 문서부터 읽는다.
`docs/` 와 `scripts/` 는 배포되지 않는다(`.vercelignore`).

## 무엇을 어디에

| 폴더 | 무엇 | 이름 | 언제 쓰나 |
|---|---|---|---|
| [`experiments/`](experiments/README.md) | 해 본 것 하나당 한 파일 — 채택이든 기각이든 | `YYYY-MM-DD-<slug>.md` | 측정 · 비교를 하고 판정을 내렸을 때. 브랜치를 버리기 전에 |
| [`perf/`](perf/README.md) | 측정 방법 · 환경별 함정 · 현재 기준값 | 고정(`README.md`) | 하네스 · 환경 · 기준값이 바뀔 때 |
| `specs/` | 설계 — 무엇을 왜 만드나 | `YYYY-MM-DD-<slug>-design.md` 등 | 큰 기능 · 구조를 시작하기 전에 |
| `plans/` | 실행 계획 — 어떤 순서로 만드나 | `YYYY-MM-DD-<slug>.md` | spec 이 정해진 뒤 |
| 루트 | 오래 쓰는 참조 문서 | 자유 | 여러 작업이 계속 참조할 때 |

- 날짜는 문서를 처음 쓴 날(실험은 판정한 날). slug 는 영어 소문자 · 하이픈.
- 한 내용은 한 곳에만 둔다. 다른 곳에선 링크한다.
- 계획 · 설계가 실험으로 끝났으면(기각 · 롤백) 실험 기록에서 그 plan · spec 을 링크한다.
- 숫자를 적을 땐 환경과 출처(커밋 · 실험 기록)를 함께 적는다.

## 언제 무엇을 쓰나

- **최적화 · 구조 변경을 시작할 때** — 먼저 `grep -ril '<키워드>' docs/experiments`. 같은 시도가 있으면 그 기록의 "다시 시도해도 되는 조건" 부터 확인한다.
- **측정했을 때** — 효과가 없어도 `experiments/` 에 템플릿대로 남기고 색인에 한 줄을 더한다. 규칙: [`experiments/README.md`](experiments/README.md#규칙).
- **기준값이 바뀌는 변경을 머지할 때** — 같은 PR 에서 [`perf/README.md`](perf/README.md#현재-기준값) 의 표를 고친다.

## 색인

### 참조
- [`react-port-plan.md`](react-port-plan.md) — React 풀포팅 + 성능 개선 계획(rev.2)
- [`scene-port-agent-spec.md`](scene-port-agent-spec.md) — 씬 포팅 에이전트 스펙(codex/claude 공용)

### specs
- [`2026-06-15-portfolio-4-perspective-restructure-design.md`](specs/2026-06-15-portfolio-4-perspective-restructure-design.md) — 4관점 재구조화 + 콘텐츠 개편 설계
- [`2026-06-16-portfolio-film-treatment.md`](specs/2026-06-16-portfolio-film-treatment.md) — 인터랙티브 필름 연출 트리트먼트
- [`2026-06-16-portfolio-film-shotlist-plan.md`](specs/2026-06-16-portfolio-film-shotlist-plan.md) — 필름 막별 샷리스트
- [`2026-06-24-scene-postfx-webgl-design.md`](specs/2026-06-24-scene-postfx-webgl-design.md) — 씬 WebGL 후처리 설계(롤백됨 → [실험 기록](experiments/2026-06-24-webgl-postfx.md))
- [`2026-07-01-portfolio-project-docs-design.md`](specs/2026-07-01-portfolio-project-docs-design.md) — /projects 문서 재구성 설계

### plans
- [`2026-06-15-portfolio-4-perspective-restructure.md`](plans/2026-06-15-portfolio-4-perspective-restructure.md) — 4관점 재구조화 실행 플랜
- [`2026-06-24-scene-postfx-webgl.md`](plans/2026-06-24-scene-postfx-webgl.md) — 씬 WebGL 후처리 실행 플랜(롤백됨)
- [`2026-07-01-portfolio-project-docs.md`](plans/2026-07-01-portfolio-project-docs.md) — /projects 문서 실행 플랜

### experiments · perf
- [`experiments/README.md`](experiments/README.md) — 규칙 · 템플릿 · 전체 색인
- [`perf/README.md`](perf/README.md) — 하네스(`scripts/bench/`) · 환경 · 기준값
