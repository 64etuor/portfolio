# Spline 히어로 지연 로드

- 날짜: 2026-06-21 · 영역: landing · 판정: **adopted**
- 한 줄 결과: 운영 Lighthouse(데스크톱) 홈 성능 54→92 — LCP 3.2→1.0 s, TBT 530→40 ms.

## 질문 · 가설
랜딩이 `@splinetool/react-spline`(런타임 ~568 KB + 3D 장면)을 정적 import 해서 메인 스레드를 막는다(JS 실행 1672 ms). 첫 페인트 뒤 유휴 시간에 불러오면 LCP · TBT 가 준다고 봤다.

## 변경
- 커밋 `6b2b655`
- 로컬 `'use client'` 재수출 래퍼(`SplineClient.tsx`) + `next/dynamic({ ssr: false })` + `requestIdleCallback` 에 마운트
- `dynamic(() => import('@splinetool/react-spline'))` 를 바로 쓰면 빌드가 실패한다("Package path . is not exported" — 패키지 exports 에 require/default 조건이 없음). 로컬 래퍼가 이를 피한다.

## 측정 방법
- 환경: 운영 커스텀 도메인(배포 미리보기 URL 은 보호되어 측정 불가), Lighthouse 데스크톱 프리셋
- 반복: 기록 없음 · 번갈아 측정: 아니오(배포 전후 비교)
- 주의: dev 서버 Lighthouse 는 의미 없다(미압축 · HMR 로 성능 ~49).

## 결과
| 지표 | 기준 | 변경 |
|---|---|---|
| Lighthouse 성능 | 54 | 92 |
| LCP | 3.2 s | 1.0 s |
| TBT | 530 ms | 40 ms |

## 판정
adopted — 차이가 측정 잡음보다 훨씬 크다.

## 왜 효과가 있었나
병목이 하나(첫 화면 메인 스레드의 큰 번들 실행)였고 그것을 첫 페인트 뒤로 옮겼다.

## 다시 시도해도 되는 조건
해당 없음(채택). 이후 랜딩은 Spline 씬 self-host(`12ca202`)로 이어졌다.

## 관련
- 커밋 `6b2b655`, `12ca202`
