// 36-bridge-experts — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 선언 두 줄 + ∞ 양쪽 이름만.

import { l } from '../_host/copy'

// 두 줄은 문장 통째로 — [m|…] 제조 · [d|…] 디지털 · [x|…] 전문가 · [lead|…] 머리말. 강조 순서는 언어마다 다르다.
export const COPY = {
  line1: l('[m|제조]를 이해하는 [d|디지털] [x|전문가]', 'A [d|digital] [x|expert] who understands [m|manufacturing]'),
  line2: l('[lead|그리고] [d|디지털]을 이해하는 [m|제조] [x|전문가]', '[lead|And] a [m|manufacturing] [x|expert] who understands [d|digital]'),
  // 캔버스
  mfg: l('제조', 'MANUFACTURING'),
  digital: l('디지털', 'DIGITAL'),
}
