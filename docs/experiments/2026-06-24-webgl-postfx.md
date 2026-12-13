# WebGL 후처리(postFX) — 씬 캔버스에 범용 CRT 효과

- 날짜: 2026-06-24 · 영역: scenes · 판정: **rejected**
- 한 줄 결과: 11개 씬에 opt-in 으로 붙였지만 체감 이득 없이 일부 씬을 상하게 해 롤백했다(18 files, −449줄).

## 질문 · 가설
2D 캔버스 씬 위에 WebGL 후처리(스캔라인 · 블룸 · 색수차)를 공용으로 얹으면 씬들의 톤이 고르게 올라갈 것이라 봤다.

## 변경
- 계획 · 설계: [`../plans/2026-06-24-scene-postfx-webgl.md`](../plans/2026-06-24-scene-postfx-webgl.md), [`../specs/2026-06-24-scene-postfx-webgl-design.md`](../specs/2026-06-24-scene-postfx-webgl-design.md)
- `postfx/` 모듈 · `useSceneCanvas` postFX 경로 · 씬 11개 opt-in · 시각 회귀 테스트

## 측정 방법
- 시각 비교(사람 눈, 실제 GPU 브라우저). 성능 측정 없음.

## 결과
- 씬들이 이미 SceneHost 필름 오버레이와 고유 룩을 갖고 있어 범용 CRT 효과가 겹쳤다.
- 밝은 씬이 씻겨 나가고(워시아웃), 그래디언트 위 스캔라인이 거슬렸다.

## 판정
rejected — 효과 대비 시각적 이득이 없다. `846279f` 로 롤백(`useSceneCanvas` · types 를 `62ed936` 상태로).

## 왜 효과가 없었나
씬마다 룩을 따로 설계했기 때문에 공용 후처리가 더할 것이 없고 덜어낼 것만 있었다.

## 다시 시도해도 되는 조건
씬 하나를 새로 만들면서 처음부터 그 씬의 룩으로 후처리를 설계할 때(공용 레이어가 아니라 씬 전용).

## 관련
- 커밋 `846279f`(롤백), `48bcfb8`(시각 회귀 베이스라인 되돌림 — [헤드리스 시각 회귀 스냅숏](2026-06-24-headless-visual-snapshots.md))
