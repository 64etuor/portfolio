// Static JSX for the gantt-cpm poster — header (title · subtitle · counts), the timeline
// (lane headers · bars with names and evidence · quarter axis · today), and one detail card.
// Holds no state; Scene.tsx owns it.

import { useId, type CSSProperties, type KeyboardEvent, type MouseEvent, type RefObject } from 'react'
import type { Locale } from '@/i18n/content'
import { SceneHost } from '../_host/SceneHost'
import s from './scene.module.css'
import { careerStats, estW, evidence, fitLabel, fmtYM, keyMetrics, layoutRows, months, shortLabel, span, wrapLabel, type RowBox } from './draw'
import { rewindPath, T0, T1, TODAY, type Row } from './data'
import { GANTT_UI, ganttData } from './data-en'

const COPY = {
  ko: {
    title: '커리어 타임라인',
    sub: '생산 현장에서 데이터와 소프트웨어로',
    stats: ['프로젝트', '회사', '년', '수상'],
    chart: '커리어 간트 차트',
    close: '닫기',
    doc: '프로젝트 문서',
    scene: '관련 장면',
    problem: '문제',
    built: '구축',
    result: '결과',
    ongoing: '진행 중',
    dur: (m: number) => (m < 12 ? `${m}개월` : `${Math.floor(m / 12)}년${m % 12 ? ` ${m % 12}개월` : ''}`),
  },
  en: {
    title: 'Career Timeline',
    sub: 'From the production floor to data and software',
    stats: ['projects', 'companies', 'years', 'awards'],
    chart: 'Career Gantt chart',
    close: 'Close',
    doc: 'Project notes',
    scene: 'Related scene',
    problem: 'Problem',
    built: 'Built',
    result: 'Result',
    ongoing: 'ongoing',
    dur: (m: number) => (m < 12 ? `${m} mo` : `${Math.floor(m / 12)} yr${m % 12 ? ` ${m % 12} mo` : ''}`),
  },
} as const

const MIN_W = 720
const STACK_W = 560
const CARD_W = 368
const NAME_PX = 11
const NOTE_PX = 9.5
const GAP = 8
const AXIS_Y = 18
export const CARD_ID = 'gantt-detail'

export interface GanttViewProps {
  locale: Locale
  rootRef: RefObject<HTMLDivElement | null>
  plotRef: RefObject<HTMLDivElement | null>
  /** 측정된 차트 폭 · 남은 높이(0 이면 아직 측정 전) */
  width: number
  availH: number
  selected: string | null
  onSelect: (id: string, viaKeyboard: boolean) => void
  onClose: () => void
  onOpenDoc: (slug: string) => void
}

interface Lane {
  co: RowBox
  rows: RowBox[]
  top: number
  bottom: number
  /** 앞 줄과의 사이 괘선 y(첫 줄은 없음) */
  rule?: number
}

/** 막대 옆 글 한 줄의 조각 — 이름 · 근거 지표 · 수상. 자리가 모자라면 뒤에서부터 뺀다. */
interface Note {
  name: string
  metric?: { k: string; v: string }
  award?: string
}
const noteW = (n: Note) =>
  estW(n.name, NAME_PX) + (n.metric ? GAP + 2 + estW(`${n.metric.k} ${n.metric.v}`, NOTE_PX + 0.5) : 0) + (n.award ? GAP + 2 + estW(`★ ${n.award}`, NOTE_PX, true) : 0)

export function GanttView({ locale, rootRef, plotRef, width, availH, selected, onSelect, onClose, onOpenDoc }: GanttViewProps) {
  const uid = useId().replace(/:/g, '')
  const c = COPY[locale]
  const L = GANTT_UI[locale]
  const { COMPANIES, PROJECTS, ROWS, MILES } = ganttData(locale)
  const stats = careerStats(COMPANIES, PROJECTS)
  const statValues = [stats.projects, stats.companies, stats.years, stats.awards]

  // 좁은 화면(폰)은 이름을 막대 위 한 줄로 올려 가로 스크롤 없이 쌓는다.
  const stacked = width > 0 && width < STACK_W
  const W = stacked ? width : Math.max(width || 1000, MIN_W)
  const x0 = stacked ? 0 : W < 900 ? 188 : W < 1100 ? 212 : 236
  const x1 = W - (stacked ? 4 : 10)
  const x = (d: Date) => x0 + span(d) * (x1 - x0)
  const { boxes, height: H } = layoutRows(ROWS, availH || 560, stacked)

  const lanes: Lane[] = []
  for (const b of boxes) {
    const prev = lanes[lanes.length - 1]
    if (b.row.tier === 0) lanes.push({ co: b, rows: [b], top: b.top, bottom: b.top + b.h, rule: prev && (prev.bottom + b.top) / 2 })
    else {
      prev.rows.push(b)
      prev.bottom = b.top + b.h
    }
  }

  const years: number[] = []
  for (let y = T0.getFullYear() + 1; y <= T1.getFullYear(); y++) years.push(y)
  const quarters: Date[] = []
  for (let d = new Date(T0); d < T1; d = new Date(d.getFullYear(), d.getMonth() + 3, 1)) if (d.getMonth() % 3 === 0 && d.getMonth() !== 0) quarters.push(d)
  const today = x(TODAY)
  const firstYearLabel = x(new Date(T0.getFullYear() + 1, 0, 1)) - x0 > 40

  const period = (t: Row) => `${fmtYM(t.start)} – ${t.ongoing ? L.present : fmtYM(t.end)}`
  const tenure = (t: Row) => `${c.dur(months(t))}${t.ongoing ? ` · ${c.ongoing}` : ''}`
  const sel = boxes.find((b) => b.row.id === selected)
  const hatch = `hatch-${uid}`

  // 이름은 막대 오른쪽 → 왼쪽 → (수상 · 지표를 덜어 가며) 다시 시도. 어디에도 안 들어가면 오른쪽에 잘라 둔다.
  const place = (full: Note, bx: number, bx2: number) => {
    const tries: Note[] = [full, { ...full, award: undefined }, { name: full.name }]
    const right = bx2 + GAP + (full.award ? 4 : 0)
    for (const n of tries) {
      if (right + noteW(n) <= W - 2) return { note: n, at: right, anchor: 'start' as const, lo: bx, hi: right + noteW(n) }
      if (bx - GAP - noteW(n) >= x0 + 4) return { note: n, at: bx - GAP, anchor: 'end' as const, lo: bx - GAP - noteW(n), hi: bx2 }
    }
    return { note: { name: fitLabel(full.name, W - 2 - right, NAME_PX) }, at: right, anchor: 'start' as const, lo: bx, hi: W }
  }
  const spots = new Map(
    stacked
      ? []
      : boxes.map(({ row: t }) => {
          const bx = x(t.start)
          return [t.id, place({ name: t.tier === 0 ? tenure(t) : shortLabel(t), metric: evidence(t), award: t.award }, bx, Math.max(x(t.end), bx + 5))]
        }),
  )

  const onRowKey = (e: KeyboardEvent, id: string) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    onSelect(id, true)
  }
  const openDoc = (e: MouseEvent, slug: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    onOpenDoc(slug)
  }

  const rowProps = (t: Row, i: number, extra = '') => ({
    'data-row': t.id,
    className: [s.row, t.tier === 0 ? s.company : '', t.kind === 'study' ? s.study : '', selected === t.id ? s.sel : '', extra].join(' '),
    style: { '--c': t.color, '--i': i } as CSSProperties,
    role: 'button',
    tabIndex: 0,
    'aria-label': `${shortLabel(t)}, ${period(t)}`,
    'aria-expanded': selected === t.id,
    'aria-controls': selected === t.id ? CARD_ID : undefined,
    onClick: (e: MouseEvent) => onSelect(t.id, e.detail === 0),
    onKeyDown: (e: KeyboardEvent) => onRowKey(e, t.id),
  })

  let rowIndex = 0
  const renderRow = ({ row: t, top, h, cy }: RowBox, lane: Lane) => {
    const i = rowIndex++
    const company = t.tier === 0
    const bh = company ? Math.min(9, h * 0.42) : Math.min(7, h * 0.4)
    const by = stacked ? top + h - bh - 5 : cy - bh / 2
    const bx = x(t.start)
    const bx2 = Math.max(x(t.end), bx + 5)
    const done = t.ongoing ? Math.min(Math.max(today, bx), bx2) : bx2
    const name = shortLabel(t)
    const metric = evidence(t)
    const spot = spots.get(t.id)
    const r = bh / 2 + 1.5

    return (
      <g key={t.id} {...rowProps(t, i)}>
        <rect className={s.hit} x={stacked ? 0 : x0 - 6} y={top} width={stacked ? W : W - x0 + 6} height={h} />
        {company && !stacked && <LaneHead lane={lane} x0={x0} period={period(t)} />}

        <g className={s.ink}>
          {t.ongoing && done < bx2 && (
            <>
              <rect className={s.ahead} x={done} y={by} width={bx2 - done} height={bh} />
              <rect className={s.aheadHatch} x={done} y={by} width={bx2 - done} height={bh} fill={`url(#${hatch})`} />
            </>
          )}
          <rect className={s.bar} x={bx} y={by} width={Math.max(2, done - bx)} height={bh} rx={1} />
          {company &&
            MILES.filter((m) => m.row === t.id).map((m) => {
              const mx = x(m.at)
              const my = by + bh / 2
              const mr = bh * 0.62
              return (
                <path key={m.label} className={s.mile} d={`M${mx} ${my - mr}L${mx + mr} ${my}L${mx} ${my + mr}L${mx - mr} ${my}Z`}>
                  <title>{m.label}</title>
                </path>
              )
            })}
          {t.award && <path className={s.star} d={star(bx2, by + bh / 2, r)} />}
        </g>

        {stacked ? (
          <text className={s.note} x={company ? 0 : 8} y={top + 9} dominantBaseline="central">
            <tspan className={company ? s.coName : s.name}>{fitLabel(company ? t.co : name, W * 0.62, company ? 13 : NAME_PX)}</tspan>
            {company ? (
              <tspan className={s.metaT} dx={GAP}>
                {period(t)}
              </tspan>
            ) : (
              metric &&
              8 + noteW({ name, metric }) < W - 8 && (
                <>
                  <tspan className={s.metricK} dx={GAP + 2}>
                    {metric.k}
                  </tspan>
                  <tspan className={s.metricV} dx={3}>
                    {metric.v}
                  </tspan>
                </>
              )
            )}
          </text>
        ) : (
          spot && (
            <text className={s.note} x={spot.at} y={cy} dominantBaseline="central" textAnchor={spot.anchor}>
              <tspan className={company ? s.metaT : s.name}>{spot.note.name}</tspan>
              {spot.note.metric && (
                <>
                  <tspan className={s.metricK} dx={GAP + 2}>
                    {spot.note.metric.k}
                  </tspan>
                  <tspan className={s.metricV} dx={3}>
                    {spot.note.metric.v}
                  </tspan>
                </>
              )}
              {spot.note.award && (
                <tspan className={s.awardT} dx={GAP + 2}>
                  ★ {spot.note.award}
                </tspan>
              )}
            </text>
          )
        )}
      </g>
    )
  }

  // 카드: 막대와 그 옆 글을 가리지 않는 쪽(넉넉한 쪽)에 둔다. 세로는 줄 높이에서 시작해 차트 바닥에 닿으면 위로 밀린다.
  const selSpot = sel && spots.get(sel.row.id)
  const cardLeft = selSpot
    ? W - selSpot.hi - 16 >= CARD_W || W - selSpot.hi > selSpot.lo
      ? Math.min(W - CARD_W - 4, selSpot.hi + 16)
      : Math.max(4, selSpot.lo - CARD_W - 16)
    : 0

  return (
    <SceneHost className={s.host} bg="var(--desk-paper)" scroll>
      <div className={s.root} ref={rootRef}>
        <header className={s.head}>
          <div className={s.headMain}>
            <p className={s.kicker}>
              Yangha Park · {T0.getFullYear()} — {TODAY.getFullYear()}
            </p>
            <h2 className={s.title}>{c.title}</h2>
            <p className={s.sub}>{c.sub}</p>
          </div>
          <dl className={s.stats}>
            {statValues.map((v, i) => (
              <div key={c.stats[i]}>
                <dt>{c.stats[i]}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </header>

        <div className={s.plot} ref={plotRef}>
          <svg
            className={[s.chart, sel ? s.hasSel : ''].join(' ')}
            width={W}
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            role="group"
            aria-label={c.chart}
          >
            <defs>
              <pattern id={hatch} width={4} height={4} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line className={s.hatchLine} x1={0} y1={0} x2={0} y2={4} />
              </pattern>
            </defs>

            <g className={s.grid} aria-hidden>
              <rect className={s.future} x={today} y={AXIS_Y} width={Math.max(0, x1 - today)} height={H - AXIS_Y} />
              {years.map((y) => {
                const gx = x(new Date(y, 0, 1))
                return <line key={y} className={s.yearLine} x1={gx} x2={gx} y1={AXIS_Y} y2={H} />
              })}
              {lanes.map((l) => l.rule !== undefined && <line key={l.co.row.id} className={s.laneRule} x1={0} x2={W} y1={l.rule} y2={l.rule} />)}
              <line className={s.axis} x1={x0} x2={x1} y1={AXIS_Y} y2={AXIS_Y} />
              {quarters.map((d) => (
                <line key={d.getTime()} className={s.tick} x1={x(d)} x2={x(d)} y1={AXIS_Y} y2={AXIS_Y + 3} />
              ))}
              {firstYearLabel && (
                <text className={s.year} x={x0 + 4} y={AXIS_Y - 6}>
                  {T0.getFullYear()}
                </text>
              )}
              {years.map((y) => (
                <g key={y}>
                  <line className={s.axis} x1={x(new Date(y, 0, 1))} x2={x(new Date(y, 0, 1))} y1={AXIS_Y - 4} y2={AXIS_Y + 5} />
                  <text className={s.year} x={x(new Date(y, 0, 1)) + 4} y={AXIS_Y - 6}>
                    {y}
                  </text>
                </g>
              ))}
            </g>

            {lanes.map((lane) => (
              <g key={lane.co.row.id} className={s.lane}>
                {lane.rows.map((b) => renderRow(b, lane))}
              </g>
            ))}

            <g className={s.today} aria-hidden>
              <line x1={today} x2={today} y1={AXIS_Y} y2={H} />
              <circle cx={today} cy={AXIS_Y} r={2.5} />
              <text x={stacked ? today - 5 : today + 5} y={AXIS_Y + 11} textAnchor={stacked ? 'end' : 'start'}>
                TODAY
              </text>
            </g>
          </svg>

          <div aria-live="polite" className={stacked ? undefined : s.cardLayer} style={stacked ? undefined : { height: H }}>
            {sel && (
              <>
                {!stacked && <div className={s.cardSpacer} style={{ height: Math.max(0, sel.top - 28) }} />}
                <div
                  id={CARD_ID}
                  data-card
                  className={[s.card, stacked ? s.sheet : ''].join(' ')}
                  role="group"
                  aria-label={shortLabel(sel.row)}
                  style={{ ...({ '--c': sel.row.color } as CSSProperties), marginLeft: stacked ? undefined : cardLeft }}
                >
                  <div className={s.cardTop}>
                    <span className={s.cardCo}>{sel.row.co}</span>
                    <button type="button" data-close className={s.close} aria-label={c.close} onClick={onClose}>
                      ×
                    </button>
                  </div>
                  <h3 className={s.cardTitle}>{sel.row.role}</h3>
                  <p className={s.cardMeta}>
                    {period(sel.row)} · {c.dur(months(sel.row))}
                  </p>
                  {sel.row.award && <p className={s.cardAward}>★ {sel.row.award}</p>}
                  <dl className={s.story}>
                    {sel.row.problem && (
                      <div>
                        <dt>{c.problem}</dt>
                        <dd>{sel.row.problem}</dd>
                      </div>
                    )}
                    {sel.row.built && (
                      <div>
                        <dt>{c.built}</dt>
                        <dd>{sel.row.built}</dd>
                      </div>
                    )}
                    {keyMetrics(sel.row).length > 0 && (
                      <div>
                        <dt>{c.result}</dt>
                        <dd className={s.result}>
                          {keyMetrics(sel.row).map((m) => (
                            <span key={m.k}>
                              <b>{m.v}</b>
                              {m.k}
                            </span>
                          ))}
                        </dd>
                      </div>
                    )}
                  </dl>
                  {sel.row.stack.length > 0 && <p className={s.stack}>{sel.row.stack.join(' · ')}</p>}
                  <CardLinks row={sel.row} doc={c.doc} scene={c.scene} onOpenDoc={openDoc} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </SceneHost>
  )
}

/** 왼쪽 칸의 회사 머리 — 회사 · 직함 · 기간, 그리고 줄 전체를 묶는 잉크 괘선. */
function LaneHead({ lane, x0, period }: { lane: Lane; x0: number; period: string }) {
  const t = lane.co.row
  const roleLines = wrapLabel(t.role, x0 - 30, 10.5, lane.rows.length >= 4 ? 2 : 1)
  const cy = lane.co.cy
  return (
    <>
      <rect className={s.headHit} x={0} y={lane.top} width={x0 - 10} height={lane.bottom - lane.top} />
      <rect className={s.laneInk} x={0} y={lane.top + 2} width={2.5} height={lane.bottom - lane.top - 4} />
      <text className={s.coName} x={12} y={cy} dominantBaseline="central">
        {fitLabel(t.co, x0 - 30, 13.5)}
      </text>
      {roleLines.map((line, k) => (
        <text key={k} className={s.roleT} x={12} y={cy + 15 + k * 13} dominantBaseline="central">
          {line}
        </text>
      ))}
      <text className={s.metaT} x={12} y={cy + 17 + roleLines.length * 13} dominantBaseline="central">
        {period}
      </text>
    </>
  )
}

function star(cx: number, cy: number, r: number) {
  let d = ''
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5
    const rr = k % 2 ? r * 0.45 : r
    d += `${k ? 'L' : 'M'}${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)}`
  }
  return d + 'Z'
}

function CardLinks({ row, doc, scene, onOpenDoc }: { row: Row; doc: string; scene: string; onOpenDoc: (e: MouseEvent, slug: string) => void }) {
  const path = rewindPath(row)
  if (!row.slug && !path) return null
  return (
    <div className={s.links}>
      {row.slug && (
        <a href={`/projects/${row.slug}`} onClick={(e) => onOpenDoc(e, row.slug!)}>
          {doc} →
        </a>
      )}
      {path && (
        <a href={path} target="_top">
          {scene} →
        </a>
      )}
    </div>
  )
}
