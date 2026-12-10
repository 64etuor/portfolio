// Pure geometry/label helpers for the gantt-cpm poster. No DOM, no scene state.
// Date/scale math reads the timeline window (T0/T1) from the data CANON.

import { T0, T1, TODAY, type Row } from './data'

export function fmtYM(d: Date) {
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function span(d: Date) {
  return (d.getTime() - T0.getTime()) / (T1.getTime() - T0.getTime())
}

/** 막대 옆 짧은 이름 — 회사 줄은 회사명, 프로젝트 줄은 역할의 앞부분(— 뒤 · 괄호 설명은 상세 카드로). */
export function shortLabel(t: Row) {
  if (t.tier === 0) return t.co
  return t.role.split(' — ')[0].replace(/\s*\(.+?\)\s*$/, '')
}

/** 글자 폭 어림(px) — 한글 ≈ 1em, 라틴 ≈ 0.56em(모노 0.6em), 공백 ≈ 0.3em. SVG 는 줄바꿈을 못 하니 배치·자르기에 쓴다. */
export function estW(text: string, fontPx: number, mono = false) {
  let w = 0
  for (const ch of text) w += (/[\u3131-\uD79D]/.test(ch) ? 0.98 : ch === ' ' ? 0.3 : mono ? 0.6 : 0.56) * fontPx
  return w
}

/** 폭 안에 들어가게 자른다. */
export function fitLabel(text: string, maxPx: number, fontPx: number, mono = false) {
  if (estW(text, fontPx, mono) <= maxPx) return text
  let out = text
  while (out.length > 1 && estW(out + '…', fontPx, mono) > maxPx) out = out.slice(0, -1)
  return out.trimEnd() + '…'
}

/** 줄을 나눈다 — ' · ' 마디에서 먼저 끊고, 안 되면 낱말 단위(최대 maxLines, 넘치면 마지막 줄 말줄임). */
export function wrapLabel(text: string, maxPx: number, fontPx: number, maxLines: number) {
  if (estW(text, fontPx) <= maxPx) return [text]
  const parts = text.split(' · ')
  if (parts.length > 1 && parts.length <= maxLines && parts.every((p) => estW(p, fontPx) <= maxPx)) return parts
  const lines: string[] = []
  let cur = ''
  for (const word of text.split(' ')) {
    const next = cur ? `${cur} ${word}` : word
    if (cur && estW(next, fontPx) > maxPx) {
      lines.push(cur)
      cur = word
    } else cur = next
  }
  if (cur) lines.push(cur)
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  kept[maxLines - 1] = fitLabel(lines.slice(maxLines - 1).join(' '), maxPx, fontPx)
  return kept
}

/** 재직·수행 개월 수 — 진행 중이면 오늘까지. */
export function months(t: Row) {
  const end = t.ongoing ? TODAY : t.end
  return Math.max(1, (end.getFullYear() - t.start.getFullYear()) * 12 + end.getMonth() - t.start.getMonth())
}

/** 막대 옆 근거 한 줄 — 학습 줄은 없음. 숫자 있는 성과 → 숫자 있는 지표 → 성과 순. */
export function evidence(t: Row) {
  if (t.tier === 0 || t.kind === 'study') return undefined
  const num = (v: string) => /\d/.test(v)
  return t.metrics.find((m) => m.cls === 'g' && num(m.v)) ?? t.metrics.find((m) => num(m.v)) ?? t.metrics.find((m) => m.cls === 'g')
}

/** 머리글 한 줄 요약 — 전부 데이터에서 센다. 회사 = 부트캠프만 거느린 줄(역량 보강)을 뺀 0단 줄. */
export function careerStats(companies: Row[], projects: Row[]) {
  const work = projects.filter((p) => p.kind !== 'study')
  const firms = companies.filter((c) => work.some((p) => p.parent === c.id))
  const first = Math.min(...companies.map((c) => c.start.getTime()))
  const years = Math.round((TODAY.getTime() - first) / (365.25 * 24 * 3600 * 1000))
  const awards = projects.filter((p) => p.award).length
  return { projects: work.length, companies: firms.length, years, awards }
}

/** 상세 카드에 올릴 지표 1–2개 — 성과(cls 'g')를 먼저. */
export function keyMetrics(t: Row) {
  return [...t.metrics].sort((a, b) => Number(b.cls === 'g') - Number(a.cls === 'g')).slice(0, 2)
}

export interface RowBox {
  row: Row
  top: number
  h: number
  cy: number
}

export const AXIS_H = 36
const UNIT_CO = 1.3
const UNIT_GAP = 0.6
const MIN_UNIT = 16
const MAX_UNIT = 30
const STACK_UNIT = 30

/** 줄 배치 — 남은 높이에 맞춰 한 줄 높이를 정한다(작으면 MIN_UNIT 으로 두고 스크롤). stacked = 이름이 막대 위 한 줄. */
export function layoutRows(rows: Row[], availH: number, stacked = false) {
  const units = rows.reduce((acc, t, i) => acc + (t.tier === 0 ? UNIT_CO + (i ? UNIT_GAP : 0) : 1), 0)
  const unit = stacked ? STACK_UNIT : Math.max(MIN_UNIT, Math.min(MAX_UNIT, (availH - AXIS_H - 6) / units))
  let y = AXIS_H
  const boxes: RowBox[] = rows.map((row, i) => {
    if (row.tier === 0 && i) y += unit * UNIT_GAP
    const h = unit * (row.tier === 0 ? UNIT_CO : 1)
    const box = { row, top: y, h, cy: y + h / 2 }
    y += h
    return box
  })
  return { boxes, height: Math.ceil(y + 6), unit }
}
