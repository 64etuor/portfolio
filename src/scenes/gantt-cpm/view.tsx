// Static JSX for the gantt-cpm poster — header (kicker · title · one quiet count line), the timeline
// (company column · project names · bars on a year axis · today), and one detail card.
// Holds no state; Scene.tsx owns it.

import { useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from 'react'
import type { Locale } from '@/i18n/content'
import { SceneHost } from '../_host/SceneHost'
import { DUR, EASE, reducedMotion, usePresence, useSwap } from '@/lib/motion'
import s from './scene.module.css'
import { careerStats, crisp, estW, fitLabel, fmtYM, groupRows, keyMetrics, layoutGroups, months, shortLabel, sideLabel, span, type GroupBox } from './draw'
import { barEnd, COLORS, rewindPath, T0, T1, TODAY, type Row } from './data'
import { GANTT_UI, ganttData } from './data-en'

const COPY = {
  ko: {
    title: '프로젝트 타임라인',
    sub: '생산 현장에서 데이터와 소프트웨어로',
    count: (p: number, c: number, a: number) => `프로젝트 ${p} · 회사 ${c} · 수상 ${a}`,
    chart: '프로젝트 타임라인 차트',
    today: '오늘',
    personal: '개인',
    close: '닫기',
    doc: '프로젝트 문서',
    scene: '관련 장면',
    problem: '문제',
    built: '구축',
    result: '결과',
    dur: (m: number) => (m < 12 ? `${m}개월` : `${Math.floor(m / 12)}년${m % 12 ? ` ${m % 12}개월` : ''}`),
  },
  en: {
    title: 'Project Timeline',
    sub: 'From the production floor to data and software',
    count: (p: number, c: number, a: number) => `${p} projects · ${c} companies · ${a} awards`,
    chart: 'Project timeline chart',
    today: 'Today',
    personal: 'Personal',
    close: 'Close',
    doc: 'Project notes',
    scene: 'Related scene',
    problem: 'Problem',
    built: 'Built',
    result: 'Result',
    dur: (m: number) => (m < 12 ? `${m} mo` : `${Math.floor(m / 12)} yr${m % 12 ? ` ${m % 12} mo` : ''}`),
  },
} as const

const COMPACT_W = 760
const CARD_W = 360
const NAME_PX = 12.5
const SIDE_PX = 11
const BAR_H = 8
const AXIS_Y = 22
const CARD_ID = 'gantt-detail'

interface GanttViewProps {
  locale: Locale
  rootRef: RefObject<HTMLDivElement | null>
  plotRef: RefObject<HTMLDivElement | null>
  /** 측정된 차트 폭 · 남은 높이(0 이면 아직 측정 전) */
  width: number
  availH: number
  /** 펼친 줄(누른 것 · 마우스를 올린 것) — 카드 · 강조 */
  selected: string | null
  onSelect: (id: string, viaKeyboard: boolean) => void
  /** 마우스가 줄 · 카드에 들고 난다(손가락 · 펜은 누르기로만) */
  onHoverRow: (id: string | null) => void
  onHoverCard: (on: boolean) => void
  /** 마우스를 올려 뜬 카드를 누르면 — 그 카드를 고정한다 */
  onPinCard: () => void
  onClose: () => void
  onOpenDoc: (slug: string) => void
}

export function GanttView({ locale, rootRef, plotRef, width, availH, selected, onSelect, onHoverRow, onHoverCard, onPinCard, onClose, onOpenDoc }: GanttViewProps) {
  const c = COPY[locale]
  const L = GANTT_UI[locale]
  const { COMPANIES, PROJECTS, ROWS } = ganttData(locale)
  const stats = careerStats(COMPANIES, PROJECTS)

  // 왼쪽부터: 회사 칸 | 프로젝트 이름 칸 | 시간 축. 좁은 화면은 회사 칸을 머리줄로 올린다(가로 스크롤 · 축소 없이 폭에 맞춘다).
  const W = Math.round(width || 1000)
  const compact = W < COMPACT_W
  const coW = compact ? 0 : W < 1000 ? 116 : 136
  const nameW = compact ? Math.round(Math.min(200, Math.max(130, W * 0.46))) : W < 1000 ? 204 : 240
  const x0 = coW + nameW + 12
  const x1 = W - 10
  const x = (d: Date) => Math.round(x0 + span(d) * (x1 - x0))
  const { boxes, height: H } = layoutGroups(groupRows(ROWS), availH || 560, compact)

  const years: number[] = []
  for (let y = T0.getFullYear() + 1; y <= T1.getFullYear(); y++) years.push(y)
  const today = x(TODAY)
  // 「오늘」 글자 — 오른쪽 끝에 붙으면 선 왼쪽에 쓴다. 그 자리와 겹치는 연도 글자는 쉰다
  const todayW = estW(c.today, 11) + 6
  const todayLeft = today + 5 + todayW > x1
  const todaySpan = todayLeft ? [today - 5 - todayW, today] : [today, today + 5 + todayW]
  const clearsToday = (yx: number) => yx + 34 < todaySpan[0] || yx > todaySpan[1]
  const firstYearLabel = x(new Date(T0.getFullYear() + 1, 0, 1)) - x0 > 40
  // 한 해 폭이 좁으면(폰) 두 자리 연도로 — 글자끼리 겹치지 않게
  const yearText = (y: number) => (x(new Date(y + 1, 0, 1)) - x(new Date(y, 0, 1)) < 44 ? `'${String(y).slice(2)}` : String(y))

  const period = (t: Row) => `${fmtYM(t.start)} – ${t.ongoing ? L.present : fmtYM(t.end)}`
  const barOf = (t: Row) => {
    const bx = x(t.start)
    return { bx, bx2: Math.max(x(barEnd(t)), bx + BAR_H) }
  }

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

  const rowProps = (t: Row, i: number, extra = '', coRole?: string) => ({
    'data-row': t.id,
    className: [s.row, t.kind === 'study' ? s.study : '', selected === t.id ? s.sel : '', extra].join(' '),
    style: { '--c': t.color, '--i': i } as CSSProperties,
    role: 'button',
    tabIndex: 0,
    // 보이는 글자(이름 · 곁말)로 시작한다 — 음성 제어로 「○○ 눌러」 하면 맞아야 한다(WCAG 2.5.3)
    'aria-label': `${t.tier === 0 ? [t.co, coRole].filter(Boolean).join(' ') : [shortLabel(t), t.color === COLORS.self ? c.personal : sideLabel(t)].filter(Boolean).join(' ')}, ${period(t)}`,
    'aria-expanded': selected === t.id,
    'aria-controls': selected === t.id ? CARD_ID : undefined,
    onClick: (e: MouseEvent) => onSelect(t.id, e.detail === 0),
    onPointerEnter: (e: PointerEvent) => e.pointerType === 'mouse' && onHoverRow(t.id),
    onPointerLeave: (e: PointerEvent) => e.pointerType === 'mouse' && onHoverRow(null),
    onKeyDown: (e: KeyboardEvent) => onRowKey(e, t.id),
  })

  let rowIndex = 0
  const renderGroup = (g: GroupBox) => {
    const co = g.group.co
    const band = barOf(co)
    // 직함은 앞마디만, 칸에 다 들어갈 때만(말줄임 없이)
    const role = co.role.split(/ · | \/ /)[0]
    const roleFits = !compact && g.slots.length >= 3 && estW(role, 11) <= coW - 22
    return (
      <g key={co.id} className={s.group} style={{ '--c': co.color } as CSSProperties}>
        {/* 회사 재직 기간 = 그 줄들 뒤의 옅은 띠 — 프로젝트가 어느 회사 시절인지 맥락만 준다 */}
        <rect className={s.band} x={band.bx} y={g.top} width={band.bx2 - band.bx} height={g.bottom - g.top} aria-hidden />
        <line className={s.bandEdge} x1={crisp(band.bx) - 1} x2={crisp(band.bx) - 1} y1={g.top} y2={g.bottom} aria-hidden />

        <g {...rowProps(co, rowIndex++, s.coCell, roleFits ? role : undefined)}>
          {compact ? (
            <>
              <rect className={s.hit} x={0} y={g.top} width={W} height={(g.headCy ?? g.top) - g.top + 10} rx={3} />
              <text className={s.coName} x={0} y={g.headCy} dominantBaseline="central">
                {co.co}
                <tspan className={s.coMeta} dx={8}>
                  {period(co)}
                </tspan>
              </text>
            </>
          ) : (
            <>
              <rect className={s.hit} x={-6} y={g.top} width={coW - 6} height={g.bottom - g.top} rx={3} />
              <rect className={s.coInk} x={0} y={g.top + 4} width={2} height={g.bottom - g.top - 8} />
              <text className={s.coName} x={10} y={g.top + 13} dominantBaseline="central">
                {fitLabel(co.co, coW - 22, 13)}
              </text>
              {roleFits && (
                <text className={s.coRole} x={10} y={g.top + 31} dominantBaseline="central">
                  {role}
                </text>
              )}
              <text className={s.coMeta} x={10} y={g.top + (roleFits ? 48 : 30)} dominantBaseline="central">
                {fmtYM(co.start)} –
              </text>
              <text className={s.coMeta} x={10} y={g.top + (roleFits ? 62 : 44)} dominantBaseline="central">
                {co.ongoing ? L.present : fmtYM(co.end)}
              </text>
            </>
          )}
        </g>

        {g.slots.map(({ row: t, top, h, cy }) => {
          const { bx, bx2 } = barOf(t)
          const done = t.ongoing ? Math.min(Math.max(today, bx), bx2) : bx2
          const by = cy - BAR_H / 2
          const name = fitLabel(shortLabel(t), nameW - 10, NAME_PX)
          const room = nameW - 10 - estW(name, NAME_PX) - 10
          const personal = t.color === COLORS.self
          const side = personal ? c.personal : sideLabel(t)
          const showSide = !compact && side && estW(side, SIDE_PX) <= room
          return (
            <g key={t.id} {...rowProps(t, rowIndex++)}>
              <rect className={s.hit} x={coW - 6} y={top + 1} width={W - coW + 6} height={h - 2} rx={3} />
              <text className={s.name} x={coW} y={cy} dominantBaseline="central">
                {name}
                {showSide && (
                  <tspan className={personal ? s.personal : s.side} dx={8}>
                    {side}
                  </tspan>
                )}
              </text>
              <g className={s.ink}>
                {t.ongoing && done < bx2 && <rect className={s.ahead} x={done} y={by} width={bx2 - done} height={BAR_H} rx={BAR_H / 2} />}
                <rect className={s.bar} x={bx} y={by} width={Math.max(BAR_H, done - bx)} height={BAR_H} rx={BAR_H / 2} />
                {t.award && <path className={s.star} d={star(bx2 + 9, cy, 5)} />}
              </g>
            </g>
          )
        })}
      </g>
    )
  }

  // 카드: 고른 막대(회사면 재직 띠)를 가리지 않는 넉넉한 쪽에. 세로는 줄 높이에서 시작해 차트 바닥에 닿으면 위로 밀린다.
  // 카드는 닫힐 때도 잠깐 남아 사라진다(usePresence) — 줄 강조는 바로 따라간다
  const { shown: cardId, state: cardState } = usePresence(selected, DUR.base)
  const selGroup = boxes.find((g) => g.group.co.id === cardId)
  const selSlot = boxes.flatMap((g) => g.slots).find((sl) => sl.row.id === cardId)
  const selRow = selGroup?.group.co ?? selSlot?.row
  const selTop = selGroup?.top ?? selSlot?.top ?? 0
  let cardLeft = 0
  if (selRow) {
    const { bx, bx2 } = barOf(selRow)
    const hi = bx2 + (selRow.award ? 18 : 0)
    cardLeft = W - hi - 20 >= CARD_W ? hi + 20 : bx - 20 >= CARD_W ? bx - 20 - CARD_W : Math.max(4, W - CARD_W - 4)
  }

  // 다른 줄로 옮겨 가면 카드가 미끄러지는 동안 내용은 앞 줄 것과 겹쳐 바뀌고(160ms), 카드 높이는 새 내용으로 줄거나 는다
  const cardSwap = useSwap(selRow ?? null, selRow ? `${selRow.id}|${locale}` : null, DUR.fast)
  const cardRef = useRef<HTMLDivElement>(null)
  const cardH = useRef(0)
  useLayoutEffect(() => {
    const el = cardRef.current
    const from = cardH.current
    const to = el?.offsetHeight ?? 0
    cardH.current = to
    // from = 0 이면 카드가 막 섰다(옮겨 간 게 아니다)
    if (!el || !from || Math.abs(from - to) < 1 || reducedMotion()) return
    el.style.overflow = 'hidden'
    const anim = el.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: DUR.base, easing: EASE.out })
    anim.onfinish = () => (el.style.overflow = '')
    return () => {
      // 미끄러지는 중에 또 바뀌면 지금 보이는 높이에서 다시 시작한다
      cardH.current = el.offsetHeight
      anim.cancel()
      el.style.overflow = ''
    }
  }, [cardSwap.n])
  const cardBody = (row: Row) => (
    <>
      <div className={s.cardTop}>
        <span className={s.cardCo}>{row.co}</span>
        <button type="button" data-close className={s.close} aria-label={c.close} onClick={onClose}>
          ×
        </button>
      </div>
      <h3 className={s.cardTitle}>{row.role}</h3>
      <p className={s.cardMeta}>
        {period(row)} · {c.dur(months(row))}
      </p>
      {row.award && <p className={s.cardAward}>★ {row.award}</p>}
      <dl className={s.story}>
        {row.problem && (
          <div>
            <dt>{c.problem}</dt>
            <dd>{row.problem}</dd>
          </div>
        )}
        {row.built && (
          <div>
            <dt>{c.built}</dt>
            <dd>{row.built}</dd>
          </div>
        )}
        {keyMetrics(row).length > 0 && (
          <div>
            <dt>{c.result}</dt>
            <dd className={s.result}>
              {keyMetrics(row).map((m) => (
                <span key={m.k}>
                  <b>{m.v}</b>
                  {m.k}
                </span>
              ))}
            </dd>
          </div>
        )}
      </dl>
      {row.stack.length > 0 && <p className={s.stack}>{row.stack.join(' · ')}</p>}
      <CardLinks row={row} doc={c.doc} scene={c.scene} onOpenDoc={openDoc} />
    </>
  )

  return (
    <SceneHost className={s.host} bg="var(--desk-paper)" scroll>
      <div className={s.root} ref={rootRef}>
        <header className={s.head}>
          <div>
            <p className={s.kicker}>
              Yangha Park · {T0.getFullYear()} – {TODAY.getFullYear()}
            </p>
            <h2 className={s.title}>{c.title}</h2>
          </div>
          <div className={s.headAside}>
            <p className={s.sub}>{c.sub}</p>
            <p className={s.count}>{c.count(stats.projects, stats.companies, stats.awards)}</p>
          </div>
        </header>

        <div className={s.plot} ref={plotRef}>
          <svg className={[s.chart, selected ? s.hasSel : ''].join(' ')} width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={c.chart}>
            <g className={s.grid} aria-hidden>
              <rect className={s.future} x={today} y={AXIS_Y} width={Math.max(0, x1 - today)} height={H - AXIS_Y} />
              {years.map((y) => {
                const gx = crisp(x(new Date(y, 0, 1)))
                return <line key={y} className={s.yearLine} x1={gx} x2={gx} y1={AXIS_Y - 6} y2={H} />
              })}
              <line className={s.axis} x1={x0} x2={x1} y1={crisp(AXIS_Y)} y2={crisp(AXIS_Y)} />
              {firstYearLabel && (
                <text className={s.year} x={x0} y={AXIS_Y - 9}>
                  {yearText(T0.getFullYear())}
                </text>
              )}
              {years.map((y) =>
                compact || clearsToday(x(new Date(y, 0, 1)) + 5) ? (
                  <text key={y} className={s.year} x={x(new Date(y, 0, 1)) + 5} y={AXIS_Y - 9}>
                    {yearText(y)}
                  </text>
                ) : null,
              )}
            </g>

            {boxes.map(renderGroup)}

            <g className={s.today} aria-hidden>
              <line x1={crisp(today)} x2={crisp(today)} y1={AXIS_Y} y2={H} />
              {!compact && (
                <text x={todayLeft ? today - 5 : today + 5} y={AXIS_Y - 9} textAnchor={todayLeft ? 'end' : undefined}>
                  {c.today}
                </text>
              )}
            </g>
          </svg>
          <div aria-live="polite" className={compact ? undefined : s.cardLayer} style={compact ? undefined : { height: H }}>
            {selRow && (
              <>
                {!compact && <div className={s.cardSpacer} style={{ height: Math.max(0, selTop - 28) }} />}
                <div
                  ref={cardRef}
                  id={CARD_ID}
                  data-card
                  data-state={cardState}
                  className={[s.card, compact ? s.sheet : ''].join(' ')}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && onHoverCard(true)}
                  onPointerLeave={(e) => e.pointerType === 'mouse' && onHoverCard(false)}
                  onPointerDown={onPinCard}
                  role="group"
                  aria-label={shortLabel(selRow)}
                  style={{
                    ...({ '--c': selRow.color } as CSSProperties),
                    marginLeft: compact ? undefined : cardLeft,
                  }}
                >
                  {cardSwap.prev && (
                    <div key={cardSwap.n - 1} className={s.cardBody} data-swap="out" inert>
                      {cardBody(cardSwap.prev)}
                    </div>
                  )}
                  <div key={cardSwap.n} className={s.cardBody} data-swap={cardSwap.swapped ? 'in' : undefined}>
                    {cardBody(selRow)}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </SceneHost>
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
