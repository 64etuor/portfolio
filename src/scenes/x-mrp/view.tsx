'use client'

import type { CSSProperties, KeyboardEvent, RefObject } from 'react'
import type { Locale } from '@/i18n/content'
import { SceneHost } from '../_host/SceneHost'
import type { Resolved } from '../_host/copy'
import type { COPY } from './copy'
import { ITEMS, WEEKS } from './data'
import type { Plan, Rec } from './mrp'
import s from './scene.module.css'

type T = Resolved<typeof COPY>

export const BG = '#06080a'

const fmt = (n: number) => n.toLocaleString('en-US')
const blank = (n: number) => (n === 0 ? '' : fmt(n))
const pct = (w: number) => `${(w / WEEKS) * 100}%`
const delay = (ms: number) => ({ '--d': ms }) as CSSProperties
const WEEK_IDX = Array.from({ length: WEEKS }, (_, w) => w)
const ROW_KEYS = ['gross', 'sched', 'poh', 'net', 'rcpt', 'rel'] as const

// 바뀐 칸 — BOM 레벨만큼 늦게 번쩍여서 전개가 아래로 흘러가는 게 보이게
const FLASH_STEP = 150

/** 트리 가이드 — 각 행의 조상 깊이별로 세로선을 이어 그릴지 */
function treeGuides() {
  const lastSibling = ITEMS.map((it, i) => !ITEMS.some((o, j) => j > i && o.parent === it.parent))
  return ITEMS.map((it, i) => {
    const cont: boolean[] = []
    let a = it.parent
    // 조상(부모의 부모부터)이 뒤에 형제를 가지면 그 깊이 세로선을 계속 긋는다
    while (a >= 0 && ITEMS[a].parent >= 0) {
      cont[ITEMS[a].level - 1] = !lastSibling[a]
      a = ITEMS[a].parent
    }
    return { last: lastSibling[i], cont }
  })
}
const GUIDES = treeGuides()

function WeekCursor({ week }: { week: number }) {
  return (
    <div className={s.cursorTrack} aria-hidden>
      <div className={s.cursor} style={{ left: pct(week), width: pct(1) }} />
    </div>
  )
}

function lotLabel(t: T, i: number) {
  const it = ITEMS[i]
  return it.min === 0 ? 'L4L' : `${t.moq} ${fmt(it.min)}`
}

function money(t: T, locale: Locale | undefined, won: number) {
  if (locale === 'en') return { v: `₩${(won / 1e6).toFixed(2)}M`, u: '' }
  return { v: fmt(Math.round(won / 1e4)), u: t.manwon }
}

export function MrpView({
  t,
  locale,
  rootRef,
  stageRef,
  live,
  mps,
  ver,
  plan,
  prevPlan,
  sel,
  week,
  onSelect,
  onWeek,
  onBump,
  onReset,
}: {
  t: T
  locale: Locale | undefined
  rootRef: RefObject<HTMLDivElement | null>
  stageRef: RefObject<HTMLDivElement | null>
  live: boolean
  mps: number[]
  ver: number
  plan: Plan
  prevPlan: Plan
  sel: number
  week: number
  onSelect: (i: number) => void
  onWeek: (w: number) => void
  onBump: (w: number, d: number) => void
  onReset: () => void
}) {
  const it = ITEMS[sel]
  const rec: Rec = plan.recs[sel]
  const prevRec: Rec = prevPlan.recs[sel]
  const amt = money(t, locale, plan.amount)
  const onMpsKey = (w: number) => (e: KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      onBump(w, e.key === 'ArrowUp' ? 1 : -1)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      onWeek(Math.max(0, Math.min(WEEKS - 1, w + (e.key === 'ArrowRight' ? 1 : -1))))
    }
  }
  const kpis = [
    { k: 'po', label: t.kpi.po, v: String(plan.po), u: t.unitCase, warn: false },
    { k: 'wo', label: t.kpi.wo, v: String(plan.wo), u: t.unitCase, warn: false },
    { k: 'risk', label: t.kpi.risk, v: String(plan.risky.length), u: t.unitItem, warn: plan.risky.length > 0 },
    { k: 'amt', label: t.kpi.amount, v: amt.v, u: amt.u, warn: false },
  ]

  return (
    <SceneHost bg={BG} film={false}>
      <div ref={rootRef} className={s.root}>
        <div ref={stageRef} className={s.stage} data-live={live ? '1' : '0'} data-locale={locale === 'en' ? 'en' : 'ko'}>
          {/* ── 머리 ── */}
          <header className={s.head}>
            <div className={`${s.in} ${s.titleBlock}`} style={delay(0)}>
              <h2 className={s.title}>{t.title}</h2>
              <div className={s.meta}>
                <span>{t.basis}</span>
                <i />
                <span>
                  W1–W{WEEKS} · {t.horizon}
                </span>
              </div>
            </div>
            <div className={s.kpis}>
              {kpis.map((k, i) => (
                <div key={k.k} className={`${s.in} ${s.kpi}`} data-warn={k.warn ? '1' : '0'} style={delay(2750 + i * 80)}>
                  <span className={s.kpiLabel}>{k.label}</span>
                  <span key={ver === 0 ? 'v' : `${k.v}`} className={`${s.kpiVal} ${ver > 0 ? s.tick : ''}`}>
                    {k.v}
                    {k.u && <small>{k.u}</small>}
                  </span>
                </div>
              ))}
            </div>
          </header>

          {/* ── 왼쪽: BOM 트리 + 품목 마스터 ── */}
          <aside className={s.side}>
            <div className={`${s.in} ${s.panelHead}`} style={delay(500)}>
              <span>{t.bom}</span>
              <span className={s.dim}>{ITEMS[0].code}</span>
            </div>
            <div className={`${s.in} ${s.bomCols}`} style={delay(560)}>
              <span>{t.bomCols.code}</span>
              <span>{t.bomCols.qty}</span>
              <span>{t.bomCols.lt}</span>
              <span>{t.bomCols.lot}</span>
            </div>
            <ul className={s.tree}>
              {ITEMS.map((x, i) => {
                const g = GUIDES[i]
                const order = ITEMS.slice(0, i).filter((o) => o.level === x.level).length
                const d = x.level === 0 ? 700 : x.level === 1 ? 980 + order * 70 : 1420 + order * 80
                const risk = plan.recs[i].risk
                return (
                  <li key={x.code} style={delay(d)}>
                    <button type="button" className={`${s.in} ${s.node}`} data-on={i === sel ? '1' : '0'} data-risk={risk ? '1' : '0'} onClick={() => onSelect(i)}>
                      <span className={s.treeCell} style={{ paddingLeft: x.level * 18 }}>
                        {g.cont.map((c, k) => (c ? <i key={k} className={s.guide} style={{ left: k * 18 + 7 }} /> : null))}
                        {x.level > 0 && <i className={`${s.elbow} ${g.last ? s.elbowLast : ''}`} style={{ left: (x.level - 1) * 18 + 7 }} />}
                        <span className={s.nodeText}>
                          <b>{x.code}</b>
                          <em>{t.items[i]}</em>
                        </span>
                      </span>
                      <span className={s.num}>{x.parent < 0 ? '—' : `×${x.qty}`}</span>
                      <span className={s.num}>{x.lt}</span>
                      <span className={s.lot}>
                        <span className={s.mb} data-k={x.price > 0 ? 'buy' : 'make'}>
                          {x.price > 0 ? t.buy : t.make}
                        </span>
                        {lotLabel(t, i)}
                      </span>
                      <span className={s.riskDot} aria-hidden />
                    </button>
                  </li>
                )
              })}
            </ul>
            <dl className={`${s.in} ${s.master}`} style={delay(1750)} key={`m-${sel}`}>
              <div>
                <dt>{t.master.lt}</dt>
                <dd>
                  {it.lt}
                  <small>{t.weekUnit}</small>
                </dd>
              </div>
              <div>
                <dt>{t.master.lot}</dt>
                <dd>{it.min === 0 ? 'L4L' : `${fmt(it.min)} / ×${fmt(it.mult)}`}</dd>
              </div>
              <div>
                <dt>{t.master.ss}</dt>
                <dd>{fmt(it.ss)}</dd>
              </div>
              <div>
                <dt>{t.master.onHand}</dt>
                <dd>{fmt(it.onHand)}</dd>
              </div>
              <div>
                <dt>{t.master.price}</dt>
                <dd>
                  {it.price > 0 ? fmt(it.price) : '—'}
                  {it.price > 0 && <small>{t.won}</small>}
                </dd>
              </div>
              <div>
                <dt>{t.master.parent}</dt>
                <dd>{it.parent < 0 ? '—' : `${ITEMS[it.parent].code} ×${it.qty}`}</dd>
              </div>
            </dl>
          </aside>

          {/* ── MPS ── */}
          <section className={`${s.grid} ${s.mps}`}>
            <WeekCursor week={week} />
            <div className={`${s.in} ${s.rowLabel} ${s.mpsLabel}`} style={{ ...delay(150), gridRow: 1 }}>
              <b>{t.mps}</b>
              <span className={s.dim}>{ITEMS[0].code}</span>
              <button type="button" className={s.reset} onClick={onReset}>
                {t.reset}
              </button>
            </div>
            {WEEK_IDX.map((w) => {
              const changed = ver > 0 && prevPlan.recs[0].gross[w] !== mps[w]
              return (
                <div key={w} className={`${s.in} ${s.mpsCell}`} data-on={w === week ? '1' : '0'} style={{ ...delay(260 + w * 55), gridRow: 1, gridColumn: w + 2 }}>
                  <span className={s.wk}>W{w + 1}</span>
                  <button type="button" className={s.mpsQty} onClick={() => onWeek(w)} onKeyDown={onMpsKey(w)} aria-label={`W${w + 1} ${t.mps} ${mps[w]}`}>
                    <span key={changed ? `c${ver}` : 'k'} className={changed ? s.tick : undefined}>
                      {fmt(mps[w])}
                    </span>
                  </button>
                  <span className={s.step}>
                    <button type="button" onClick={() => onBump(w, -1)} aria-label={`${t.down} W${w + 1}`}>
                      −
                    </button>
                    <button type="button" onClick={() => onBump(w, 1)} aria-label={`${t.up} W${w + 1}`}>
                      +
                    </button>
                  </span>
                </div>
              )
            })}
          </section>

          {/* ── 선택 품목 MRP 레코드 ── */}
          <section className={`${s.grid} ${s.record}`} key={`r-${sel}`}>
            <WeekCursor week={week} />
            <div className={s.fence} style={{ gridColumn: `2 / span ${Math.min(it.lt, WEEKS)}` }}>
              <span className={`${s.in} ${s.fenceLabel}`} style={delay(1850)}>
                {t.fence}
              </span>
              <span className={s.fenceFill} style={delay(1800)} />
            </div>
            <div className={`${s.in} ${s.recHead}`} style={delay(1350)}>
              <b>{it.code}</b>
              <span>{t.items[sel]}</span>
              <span className={s.mb} data-k={it.price > 0 ? 'buy' : 'make'}>
                {it.price > 0 ? t.buy : t.make}
              </span>
              {rec.risk && <span className={s.badge}>{t.risk}</span>}
            </div>
            {WEEK_IDX.map((w) => (
              <div key={w} className={`${s.in} ${s.wkHead}`} style={{ ...delay(1420 + w * 30), gridRow: 2, gridColumn: w + 2 }}>
                W{w + 1}
              </div>
            ))}
            {ROW_KEYS.map((rk, r) => (
              <div key={rk} className={`${s.in} ${s.rowLabel}`} data-row={rk} style={{ ...delay(1480 + r * 150), gridRow: r + 3 }}>
                {t.rows[r]}
              </div>
            ))}
            {ROW_KEYS.flatMap((rk, r) =>
              WEEK_IDX.map((w) => {
                const v = rec[rk][w]
                const changed = ver > 0 && prevRec[rk][w] !== v
                const short = rk === 'poh' && rec.short[w]
                return (
                  <div
                    key={`${rk}${w}-${changed ? ver : 0}`}
                    className={`${s.in} ${s.cell} ${changed ? s.chg : ''}`}
                    data-row={rk}
                    data-short={short ? (v < 0 ? '2' : '1') : '0'}
                    data-on={w === week ? '1' : '0'}
                    style={
                      { ...delay(1540 + r * 150 + w * 38), '--fd': `${it.level * FLASH_STEP}ms`, '--q': `${r * 22 + w * 14}ms`, gridRow: r + 3, gridColumn: w + 2 } as CSSProperties
                    }
                  >
                    {rk === 'poh' ? fmt(v) : blank(v)}
                  </div>
                )
              }),
            )}
            <div className={s.ltLayer} style={{ gridRow: ROW_KEYS.length + 2 }} aria-hidden>
              {rec.orders.map((o, i) => (
                <span key={o.rcpt} className={s.ltBar} style={{ ...delay(live ? 120 + it.level * FLASH_STEP : 2450 + i * 90), left: pct(o.rel + 0.5), width: pct(o.rcpt - o.rel) }}>
                  <small>L/T {it.lt}</small>
                </span>
              ))}
            </div>
          </section>

          {/* ── 전 품목 계획오더 발주 ── */}
          <section className={`${s.grid} ${s.matrix}`}>
            <WeekCursor week={week} />
            <div className={`${s.in} ${s.panelHead} ${s.matHead}`} style={delay(2050)}>
              <span>{t.releases}</span>
            </div>
            {ITEMS.map((x, i) => {
              const r = plan.recs[i]
              const pr = prevPlan.recs[i]
              return [
                <button
                  key={`l${i}`}
                  type="button"
                  className={`${s.in} ${s.matLabel}`}
                  data-on={i === sel ? '1' : '0'}
                  data-risk={r.risk ? '1' : '0'}
                  style={{ ...delay(2100 + i * 70), gridRow: i + 2 }}
                  onClick={() => onSelect(i)}
                >
                  <span className={s.riskDot} aria-hidden />
                  <b>{x.code}</b>
                  <span className={s.lvl}>L{x.level}</span>
                </button>,
                ...WEEK_IDX.map((w) => {
                  const v = r.rel[w]
                  const changed = ver > 0 && pr.rel[w] !== v
                  return (
                    <div
                      key={`c${i}-${w}-${changed ? ver : 0}`}
                      className={`${s.in} ${s.mcell} ${changed ? s.chg : ''}`}
                      data-k={v > 0 ? (x.price > 0 ? 'buy' : 'make') : '0'}
                      data-short={r.short[w] ? '1' : '0'}
                      data-on={i === sel ? '1' : '0'}
                      style={{ ...delay(2140 + i * 70 + w * 25), '--fd': `${x.level * FLASH_STEP}ms`, gridRow: i + 2, gridColumn: w + 2 } as CSSProperties}
                    >
                      {blank(v)}
                    </div>
                  )
                }),
              ]
            })}
          </section>
        </div>
      </div>
    </SceneHost>
  )
}
