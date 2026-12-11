// 32-the-connector — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 선언 두 줄 + 양쪽 이름만.

import { l } from '../_host/copy'

export const COPY = {
  // neg 는 지워지는 낱말
  line1: { pre: l('성공적인 DX·AX의 핵심은 기술이 ', 'The key to DX and AX is '), neg: l('아닙니다.', 'not technology.') },
  // acc1 · acc2 는 강조 — 영어는 낱말 순서가 다르다
  line2: {
    a: l('현장과 기술을 ', "It's the "),
    acc1: l('연결', 'person'),
    b: l('하는 ', ' who '),
    acc2: l('사람', 'connects'),
    c: l('입니다.', ' the shop floor and the tech.'),
  },
  // 캔버스
  field: l('현장', 'FIELD'),
  tech: l('기술', 'TECH'),
}
