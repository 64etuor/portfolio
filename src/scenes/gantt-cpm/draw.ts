// Pure geometry/label helpers for the gantt-cpm poster. No DOM, no scene state.
// Date/scale math reads the timeline window (T0/T1) from the data CANON.

import { T0, T1, TODAY, type Row } from './data'

export function fmtYM(d: Date) {
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function span(d: Date) {
  return (d.getTime() - T0.getTime()) / (T1.getTime() - T0.getTime())
}

/** 프로젝트 이름 — 역할의 앞부분(— 뒤 · 괄호 설명은 곁말 · 상세 카드로). 회사 줄은 회사명. */
export function shortLabel(t: Row) {
  if (t.tier === 0) return t.co
  return t.role.split(' — ')[0].replace(/\s*\(.+?\)\s*$/, '')
}

/** 이름 옆 곁말 — 역할의 — 뒤(기술 · 한 줄 설명). 없으면 undefined. */
export function sideLabel(t: Row) {
  return t.tier === 0 ? undefined : t.role.split(' — ')[1]
}

/** 글자 폭 어림(px) — 한글 ≈ 1em, 라틴 ≈ 0.56em(모노 0.6em), 공백 ≈ 0.3em. SVG 는 줄바꿈을 못 하니 배치·자르기에 쓴다. */
export function estW(text: string, fontPx: number, mono = false) {
  let w = 0
  for (const ch of text) w += (/[ㄱ-힝]/.test(ch) ? 0.98 : ch === ' ' ? 0.3 : mono ? 0.6 : 0.56) * fontPx
  return w
}

/** 폭 안에 들어가게 자른다. */
export function fitLabel(text: string, maxPx: number, fontPx: number, mono = false) {
  if (estW(text, fontPx, mono) <= maxPx) return text
  let out = text
  while (out.length > 1 && estW(out + '…', fontPx, mono) > maxPx) out = out.slice(0, -1)
  return out.trimEnd() + '…'
}

/** 재직·수행 개월 수 — 진행 중이면 오늘까지. */
export function months(t: Row) {
  const end = t.ongoing ? TODAY : t.end
  return Math.max(1, (end.getFullYear() - t.start.getFullYear()) * 12 + end.getMonth() - t.start.getMonth())
}

/** 머리글 한 줄 요약 — 전부 데이터에서 센다. 회사 = 부트캠프만 거느린 줄(역량 보강)을 뺀 0단 줄. */
export function careerStats(companies: Row[], projects: Row[]) {
  const work = projects.filter((p) => p.kind !== 'study')
  const firms = companies.filter((c) => work.some((p) => p.parent === c.id))
  const awards = projects.filter((p) => p.award).length
  return { projects: work.length, companies: firms.length, awards }
}

/** 상세 카드에 올릴 지표 1–2개 — 성과(cls 'g')를 먼저. */
export function keyMetrics(t: Row) {
  return [...t.metrics].sort((a, b) => Number(b.cls === 'g') - Number(a.cls === 'g')).slice(0, 2)
}

export interface Group {
  co: Row
  rows: Row[]
}

/** 회사(0단) 아래로 프로젝트를 묶는다 — ROWS 순서 그대로. */
export function groupRows(rows: Row[]) {
  const out: Group[] = []
  for (const r of rows) {
    if (r.tier === 0) out.push({ co: r, rows: [] })
    else out[out.length - 1]?.rows.push(r)
  }
  return out
}

export interface Slot {
  row: Row
  /** 줄 위 · 높이 · 가운데(정수 px — 글자 · 막대가 픽셀 격자에 앉게) */
  top: number
  h: number
  cy: number
}

export interface GroupBox {
  group: Group
  top: number
  bottom: number
  /** 좁은 화면: 회사 이름 머리줄의 가운데 */
  headCy?: number
  slots: Slot[]
}

export const AXIS_H = 34
const GROUP_GAP = 10
const HEAD_H = 24
const MIN_ROW = 22
const MAX_ROW = 30

/** 줄 배치 — 남은 높이에 맞춰 한 줄 높이를 정한다(모자라면 MIN_ROW 로 두고 스크롤). compact = 회사 이름이 머리줄로. */
export function layoutGroups(groups: Group[], availH: number, compact: boolean) {
  const n = groups.reduce((a, g) => a + g.rows.length, 0)
  const fixed = AXIS_H + GROUP_GAP * (groups.length - 1) + (compact ? HEAD_H * groups.length : 0) + 4
  const rowH = Math.floor(Math.max(MIN_ROW, Math.min(MAX_ROW, (availH - fixed) / n)))
  let y = AXIS_H
  const boxes: GroupBox[] = groups.map((group, gi) => {
    if (gi) y += GROUP_GAP
    const top = y
    let headCy: number | undefined
    if (compact) {
      headCy = y + Math.round(HEAD_H / 2) + 2
      y += HEAD_H
    }
    const slots = group.rows.map((row) => {
      const s = { row, top: y, h: rowH, cy: y + Math.round(rowH / 2) }
      y += rowH
      return s
    })
    return { group, top, bottom: y, headCy, slots }
  })
  return { boxes, height: y + 4, rowH }
}

/** 1px 선을 픽셀 가운데에 — 1x 화면에서 두 픽셀로 번지지 않게. */
export const crisp = (v: number) => Math.round(v) + 0.5
