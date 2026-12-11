// 29-lost-in-translation — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 질문 한 줄 · 답 한 줄(강조 낱말 하나) · 레이어 이름 · 상태 낱말만.

import { l } from '../_host/copy'

export const COPY = {
  // 낱말 단위로 흔들리며 사라진다 — 띄어쓰기로 나눈다
  question: l('왜 시스템 구축은 늘 어려울까요?', 'Why is building systems always so hard?'),
  // 답 — em 은 앞뒤 글자에 붙어 한 낱말 안에서 강조된다
  answer: {
    pre: l('기술의 문제가 아니라, ', "It's not a technology problem. It's a "),
    em: l('소통', 'communication'),
    post: l('의 문제일 수 있습니다.', ' problem.'),
  },
  // LAYERS · BASE 와 같은 순서
  layers: [l('배포', 'DEPLOY'), l('구현', 'BUILD'), l('설계', 'DESIGN'), l('요구사항', 'SPEC'), l('소통', 'COMMUNICATION')],
  phases: [l('질문', 'QUESTION'), l('번역', 'TRANSLATING…'), l('해체', 'DECODING'), l('소통', 'COMMUNICATION')],
}
