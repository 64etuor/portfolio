// 38-ending-catchphrase — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 마지막 선언 두 줄만.

import { l } from '../_host/copy'

// 문장 통째로 — [acc|…] 강조 · [mono|…] 고정폭. 강조 순서는 언어마다 다르다.
export const COPY = {
  l1: l('제조와 [mono|IT]를 [acc|잇는] 사람,', 'The one who [acc|connects] manufacturing and [mono|IT],'),
  l2: l('[acc|미래]를 만드는 사람.', 'the one who builds [acc|the future].'),
}
