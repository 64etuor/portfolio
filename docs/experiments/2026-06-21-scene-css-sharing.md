# 씬 CSS 공유 · route group 으로 씬 CSS 떼어내기

- 날짜: 2026-06-21 · 영역: css · build · 판정: **rejected**
- 한 줄 결과: 두 시도 모두 Next 15 + Tailwind 4 빌드에서 안 된다 — @keyframes 는 모듈 간에 공유되지 않고, `app/(scene)/` 로 옮겨도 636 KB 씬 CSS 가 루트 레이아웃에 남는다. 둘 다 되돌렸다.

## 질문 · 가설
1. 씬마다 복사된 @keyframes(grain · blink · pulse 등)를 한 곳에 모으면 CSS 가 준다.
2. 씬 라우트를 route group `app/(scene)/` 로 옮기면 씬 CSS 가 그 라우트에서만 로드된다.

## 변경
각각 시도 후 되돌림(커밋 없음). 같은 날 대신 들어간 것: phosphor 색 토큰(`var(--scene-phos*)`, `_styles/tokens.css`) + 죽은 CSS 제거(`91bfc84`).

## 측정 방법
- 빌드 결과물 확인: 빌드 매니페스트에서 `/layout` 에 붙은 CSS 크기, 화면에서 애니메이션 동작 여부(사람 눈).

## 결과
| 시도 | 결과 |
|---|---|
| `animation: :global(name)` | PostCSS 오류 "Double colon" |
| 전역 CSS 의 keyframe 을 `.module.css` 에서 참조 | 참조가 `scene_scene-grain__hash` 로 스코프되어 아무것도 가리키지 않음 → 애니메이션이 **조용히 멈춤** |
| 씬 라우트를 `app/(scene)/` 로 이동 | 매니페스트상 `/layout` 에 636 KB 그대로. 생성되는 라우트 타입도 깨짐 |

## 판정
rejected — keyframes 는 씬마다 로컬로 둔다. 씬 CSS 는 루트에 올라가는 것을 받아들인다.

## 왜 효과가 없었나
- CSS Modules 는 `animation` 안의 이름을 스코프한다. 사용자 정의 속성(`--*`)은 스코프되지 않아서 토큰 공유는 된다.
- Next 는 dynamic import 된 씬의 CSS 를 cssChunking · next/dynamic · route group 과 무관하게 루트로 끌어올린다. 실제 비용은 작다(해시된 불변 파일이라 첫 방문 뒤 캐시).

## 다시 시도해도 되는 조건
Next 가 dynamic import CSS 를 라우트 단위로 나누게 되거나(메이저 업그레이드), 씬 CSS 를 CSS Modules 밖(예: 런타임 주입)으로 옮기기로 할 때.

## 관련
- 커밋 `91bfc84`
- [Spline 히어로 지연 로드](2026-06-21-lazy-spline-hero.md) — 같은 날 채택된 것
