// x-weld-doe — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// DOE 분석 툴이 실제로 띄우는 것만 — 인자 · 축 · 단계 · KPI. 회사 · 기간 키커와 설명문은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  title: l('초음파 용착 DOE', 'Ultrasonic welding DOE'),
  factors: l('인자: 진폭 · 가압력 · 시간', 'Factors: amplitude · pressure · time'),
  phases: [l('불량 현황', 'Baseline'), l('DOE 런', 'DOE runs'), l('RSM 적합', 'RSM fit'), l('최적 조건', 'Optimum')],
  timeLabel: l('용착 시간', 'Weld time'),
  low: l('low', 'low'),
  high: l('high', 'high'),
  counterLabel: l('용착 불량률', 'Weld defect rate'),
  counterFrom: l('기준 15.0%', 'Baseline 15.0%'),
  final: l('0%대', '<1%'),
  rework: l('재작업 공수비용 −3,200만원/년', 'Rework labor −₩32M/yr'),
  reworkNote: l('임율 6.3원/초', '₩6.3 per labor-second'),
  scrap: l('폐기 비용 −3,600만원/년', 'Scrap cost −₩36M/yr'),
  scrapNote: l('폐기 단가 7,688원', '₩7,688 per scrapped unit'),
  axisA: l('진폭 →', 'Amplitude →'),
  axisP: l('가압력 →', 'Pressure →'),
  axisD: l('불량률 %', 'Defect %'),
  start: l('기존 조건 · 15%', 'Current setting · 15%'),
  opt: l('최적 조건 창', 'Optimal window'),
  legend: [l('시간 low', 'time low'), l('시간 high', 'time high'), l('중심점', 'center pt')],
  aria: l('초음파 용착 DOE 응답 곡면: 불량률 15%에서 0%대로', 'Ultrasonic welding DOE response surface: defect rate from 15% to under 1%'),
}
