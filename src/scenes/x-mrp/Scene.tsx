'use client'

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { TIMELINE } from './timeline'
import { COPY } from './copy'
import { BG, ITEMS, LLC, PER_PACK, WEEKS } from './data'
import { CALLOUTS } from './hero'
import { setupMrp } from './runtime'
import s from './scene.module.css'

const REC_ROWS = ['gross', 'sched', 'poh', 'net', 'rcpt', 'rel'] as const

// MRP — 배터리팩이 BOM 그대로 분해돼 품목 행이 되고, 저수준코드 순 전개 → 셀 발주일 경과 → 페깅 → 대체 리드타임으로 계획이 선다.
// 움직이는 값 · 라벨 위치는 runtime 이 [data-hud] 로 찾아 쓴다.
export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene((ctx) => setupMrp(ctx, c), {
    running,
    holoStart: TIMELINE.mps[1],
    onReady,
    background: BG,
    fov: 30,
    exposure: 1.05,
  })
  const weeks = Array.from({ length: WEEKS }, (_, w) => w)

  return (
    <SceneHost bg={BG} film={false} label={c.aria}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
      <div className={s.hud} data-hud="root" data-locale={locale === 'en' ? 'en' : 'ko'}>
        <div className={s.veil} data-hud="veil" style={{ background: BG }} aria-hidden />
        <div className={s.tag} aria-hidden>
          <span className={s.tagDot} />
          <span className={s.tagTitle}>{c.title}</span>
        </div>

        {CALLOUTS.map((co, i) => {
          const it = ITEMS[co.row]
          return (
            <div key={i} className={s.callout} data-hud={`co-${i}`} data-side={co.side} style={{ opacity: 0 }} aria-hidden>
              <span className={s.coDot} />
              <span className={s.coBody}>
                <span className={s.coCode}>{it.code}</span>
                <span className={s.coName}>{c.names[co.row]}</span>
                <span className={s.coQty}>
                  {co.row === 0 ? (
                    `${c.mps} · ${c.ea}`
                  ) : it.parents.length > 1 ? (
                    <>
                      {it.parents.map((p) => `×${p.qty} ${ITEMS[p.i].code}`).join(' + ')} · {PER_PACK[co.row]} <span className={s.coPer}>{c.perPack}</span>
                    </>
                  ) : (
                    <>
                      ×{it.parents[0].qty} <span className={s.coPer}>{c.per}</span>
                      {it.parents[0].i > 0 ? (
                        <>
                          {' '}
                          · {PER_PACK[co.row]} <span className={s.coPer}>{c.perPack}</span>
                        </>
                      ) : null}
                    </>
                  )}
                </span>
              </span>
            </div>
          )
        })}

        {ITEMS.map((it, i) => (
          <button key={it.code} type="button" className={s.row} data-hud={`row-${i}`} style={{ opacity: 0 }} tabIndex={-1}>
            <span className={s.rowTop}>
              <span className={s.lvl}>
                {c.llc} {LLC[i]}
              </span>
              <span className={s.rowCode}>{it.code}</span>
              {it.parents.length ? <span className={s.rowQty}>{it.parents.map((p) => `×${p.qty}`).join(' ')}</span> : null}
              {it.parents.length > 1 ? <span className={s.rowShared}>{c.shared}</span> : null}
            </span>
            <span className={s.rowMeta}>
              {c.lt} {it.lt}
              {c.wk} · {it.min > 0 ? `${c.moq} ${it.min.toLocaleString('en-US')} ×${it.mult.toLocaleString('en-US')}` : c.l4l}
            </span>
          </button>
        ))}
        {ITEMS.map((it, i) => (
          <div key={it.code} className={s.rowTag} data-hud={`tag-${i}`} style={{ opacity: 0 }} aria-hidden>
            {it.code}
          </div>
        ))}
        {weeks.map((w) => (
          <div key={w} className={s.week} data-hud={`wk-${w}`} style={{ opacity: 0 }} aria-hidden>
            {c.week}
            {w + 1}
          </div>
        ))}
        <div className={s.pdLabel} data-hud="pd" style={{ opacity: 0 }} aria-hidden>
          {c.pd}
        </div>
        <div className={s.todayLabel} data-hud="today" style={{ opacity: 0 }} aria-hidden>
          {c.today}
        </div>
        {weeks.map((w) => (
          <div key={w} className={s.mpsVal} data-hud={`mps-${w}`} style={{ opacity: 0 }} aria-hidden />
        ))}
        {weeks.map((w) => (
          <div key={w} className={s.qty} data-hud={`q-${w}`} style={{ opacity: 0 }} aria-hidden />
        ))}

        <div className={s.ex} data-hud="ex" data-state="hot" style={{ opacity: 0 }} aria-hidden>
          <div className={s.exHead}>
            <span className={s.exDot} />
            <span data-hud="exHead">{c.ex.head}</span>
          </div>
          <div className={s.exLine} data-hud="exLate" />
          <div className={s.exSub} data-hud="exNeed" />
          <div className={s.exPeg} data-hud="exPeg" />
          <div className={s.exAct} data-hud="exAct" />
          <div className={s.exSum} data-hud="exSum" />
        </div>

        <div className={s.rec} data-hud="rec" style={{ opacity: 0 }} aria-hidden>
          <div className={s.recHead}>
            <span className={s.recCode} data-hud="recCode" />
            <span className={s.recName} data-hud="recName" />
            <span className={s.recMeta} data-hud="recMeta" />
          </div>
          <table className={s.recTable}>
            <thead>
              <tr>
                <th />
                <th>{c.ohPd}</th>
                {weeks.map((w) => (
                  <th key={w}>
                    {c.week}
                    {w + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {REC_ROWS.map((r) => (
                <tr key={r} data-row={r}>
                  <th>{c.rec[r]}</th>
                  {[-1, ...weeks].map((w) => (
                    <td key={w} data-hud={`rc-${r}-${w + 1}`} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={s.ctl} data-hud="ctl" style={{ opacity: 0 }}>
          <span className={s.ctlLabel}>{c.mps}</span>
          <button type="button" className={s.btn} data-hud="prev" aria-label={c.ctl.prev}>
            ‹
          </button>
          <span className={s.ctlWeek} data-hud="ctlWeek" />
          <button type="button" className={s.btn} data-hud="next" aria-label={c.ctl.next}>
            ›
          </button>
          <button type="button" className={s.btn} data-hud="dec" aria-label={c.ctl.down}>
            −
          </button>
          <span className={s.ctlVal} data-hud="ctlVal" />
          <button type="button" className={s.btn} data-hud="inc" aria-label={c.ctl.up}>
            +
          </button>
          <button type="button" className={s.toggle} data-hud="exp" aria-pressed="true">
            <span className={s.toggleBox} />
            {c.ctl.expedite}
          </button>
          <button type="button" className={s.reset} data-hud="reset">
            {c.ctl.reset}
          </button>
        </div>
      </div>
    </SceneHost>
  )
}
