// x-lob-balance — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 라인 밸런싱 차트 · 검사기 화면에 실제로 찍히는 것만 — 공정 이름 · C/T · 지그 · 생산성. 회사 · 기간 키커와 단계 캡션은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  aria: l('LOB · 소형 배터리팩 라인 · 생산성 +24%', 'LOB · small battery-pack line · productivity +24%'),
  title: l('LOB · 소형 배터리팩 라인', 'LOB · Small battery-pack line'),
  neck: l('Neck 공정', 'Neck process'),
  ft: l('Core-pack Function Test', 'Core-pack Function Test'),
  jigNeck: l('커팅 Jig', 'Cutting jig'),
  jigFt: l('포고핀 2라인 · 웨이크업', 'Pogo wake-up · 2 lines'),
  bottleneck: l('병목 C/T', 'Bottleneck C/T'),
  balanced: l('라인 균형', 'Line balanced'),
  heroLabel: l('생산성', 'Productivity'),
  heroSub: l('연 4,437만원', '₩44.37M / yr'),
  foot: l('막대 = 공정 C/T(상대) · 무표기 공정은 예시', 'Bar = station C/T (relative) · unlabeled = illustrative'),
  // 기능검사기 화면(캔버스)
  ftScreen: {
    title: l('CORE-PACK 기능검사', 'CORE-PACK FT'),
    sleepSub: l('지그 없음 · 셀 슬립', 'No jig · cell asleep'),
    wakeSub: l('2라인 · 회로에 전류', '2 lines · current in'),
    testSub: l('2라인 · 기능검사', '2 lines · function test'),
    readySub: l('2라인 · 웨이크업 지그', '2 lines · wake-up jig'),
    sleep: l('슬립', 'SLEEP'),
    wake: l('웨이크업', 'WAKE-UP'),
    test: l('검사', 'TEST'),
    ready: l('대기', 'READY'),
  },
}
