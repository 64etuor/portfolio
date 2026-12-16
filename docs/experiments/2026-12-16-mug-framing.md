# 머그를 옮기고 오프닝에서 정리대를 프레임 밖에 두기

- 날짜 2026-12-16 · 영역 desk · 판정 adopted
- 책상 모형에 벌집 속컵을 추가하고, 오프닝은 세 가지 화면 비율에서 머그만 중심에 남겼다.

## 질문 · 가설

머그를 앞쪽으로 옮기면 오프닝에서 정리대가 사라지는가? 정리대를 장면에서 숨기면 카메라가 물러날 때 갑자기 나타나므로 실제 배치와 시점으로 해결한다.

## 변경

- main의 3079f8d 기준. room/constants.ts와 paper.ts에서 머그와 펜 위치, opening.ts에서 촬영 각도를 조정했다.
- room/organizer.ts의 책상 모형은 01_honeycomb_cup.stl 윗면에서 읽은 육각형과 가장자리 단면을 단순화해 사용한다. 카탈로그는 계속 원본 STL을 쓴다.

## 확인 방법과 결과

macOS Chromium Metal, Next.js 개발 서버, CPU·네트워크 감속 없음. 작업실의 `?weather=clear&opening-capture`에서 `__deskOpening.shot`과 `render`로 구도별 정지 화면을 비교했다. 성능 측정은 하지 않았다.

- 머그 좌표를 (72, 37)에서 (50, 58)로 옮겼을 때 가로 화면 위쪽과 세로 화면 왼쪽에 정리대가 남았고 펜이 잔에 겹쳤다.
- 최종 좌표 (56, 60)에서 가로는 내려다보는 각도를 높이고 세로는 왼쪽에서 바라봤다. 정리대 근접 화면에서 벌집 칸과 펜 세 자루도 확인했다.
- `PREVIEW_BASE=http://localhost:3468 npm run gen:coffee-opening`으로 낮·밤의 wide 1600×1000 및 hd 1920×1080(DPR 1), tall 430×932(DPR 2)를 촬영한다. 결과는 public/room/opening 및 src/lib/desk/opening-geometry.ts에서 확인한다.
