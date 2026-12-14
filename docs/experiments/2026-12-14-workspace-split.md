# Workspace 분리 전후의 첫 화면과 장면 검사

- 날짜: 2026-12-14 · 영역: desk · test · 판정: adopted
- 한 줄 결과: 7개 경로의 서버 HTML이 빌드 식별자를 제외하고 일치했고, 전체 E2E 75개가 통과했다.

## 질문 · 가설

Workspace의 도우미를 분리해도 서버가 보내는 화면과 첫 방문의 커피 오프닝이 유지되는가? 특히 소프트웨어 렌더러에서 김 영상이 멈춘 뒤 다시 재생되는지 확인했다.

## 변경

- `feat/opening-brewing-chip` · `94c55a4..a74c606` · 6개 파일 +244/−213. 화면 배치, 아이콘, 명함, 인쇄 글꼴과 오프닝 DOM 처리를 분리했다.
- `b27eb09` · 테스트 1개 파일 +6/−2. three.js 장면에서만 axe 검사 전에 그림 영역의 캔버스가 붙을 때까지 기다린다.

## 측정 방법

- macOS Apple M4 Pro · Playwright Chromium · 프로덕션 빌드 · 1440×900, DPR 1 · CPU 감속 없음 · localhost · 기본 테마.
- 기준 `94c55a4`와 변경 `a74c606`을 별도 디렉터리에서 같은 의존성으로 빌드했다. `npm run check:budget`과 빌드의 서버 HTML을 대조했다. 경로는 `/`, `/film`, `/projects`, `/resume`, `/s/scm`, `/scenes`, `/skills`다.
- `scripts/bench/lib.mjs`의 launch로 Metal과 SwiftShader에서 새 컨텍스트를 열었다. 첫 방문 시 매 프레임 김 영상의 data-lean과 재생 여부를 기록하고, main의 data-ready가 1이 된 뒤 영상 제거와 캔버스 불투명도를 확인했다.
- `/?opening-capture`에서 `window.__deskOpening.render('full')`이 반환한 데이터 URL의 SHA-256을 비교했다. 렌더러별로 두 빌드를 한 번씩 대조한 기능 확인이며 시간 성능은 판정하지 않았다.

## 결과

| 확인 항목 | 기준 | 변경 |
|---|---|---|
| 홈 첫 로드 JS gzip | 159,742 B | 159,730 B |
| 전체 JS gzip (예산 1,073 KB) | 1,037.7 KB | 1,037.7 KB |
| Metal 촬영 SHA-256 앞 12자리 | 329605277683 | 329605277683 |
| SwiftShader 촬영 SHA-256 앞 12자리 | 98f87607be69 | 98f87607be69 |

두 빌드 모두 Metal에서는 김 영상이 계속 재생됐다. SwiftShader에서는 영상 3개에 lean 표시가 붙고 재생 수가 0이 됐다가 표시가 풀리며 1개가 다시 재생됐다. 네 경우 모두 영상이 제거되고 캔버스 불투명도가 1이 됐으며 첫 방문 오류는 없었다.

빌드 ID와 청크 해시를 정규화한 뒤 7개 HTML이 일치했다. 앞서 같은 작업 디렉터리에서 연속 빌드한 기록은 홈 JS 155.1 → 155.2 KB였다. 빌드 간 소폭 차이로 크기 절감 효과를 주장하지 않는다.

## 판정 · 남은 확인

분리를 채택했다. 초기 E2E에서 실패한 두 장면(`/s/scm`, `/s/excel-to-db`)은 networkidle 이후에도 캔버스가 없을 때 axe가 페이지 배경으로 대비를 계산했다. 캔버스를 기다린 뒤 프로덕션 서버에서 `PW_BASE_URL=http://localhost:3000 npm run test:e2e -- --workers=4`로 75개 모두 통과했다.

캔버스가 있으면 axe가 배경을 판정하지 못해 incomplete로 남길 수 있다. 어두운 배경에서 HUD 글자색 `#5b6063`의 대비가 약 3.2:1인 경우가 있어 실제 장면별 가독성은 따로 검토해야 한다. 색상과 axe 규칙은 유지했다.
