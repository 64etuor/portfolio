'use client'

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { BG, ITEMS, WEEKS } from './data'
import { setupMrp } from './runtime'
import s from './scene.module.css'

// MRP — 배터리팩이 BOM 레벨 순으로 분해돼 품목 행에 내려앉고, 계획오더가 리드타임만큼 왼쪽으로 미끄러진다.
// 움직이는 값 · 라벨 위치는 runtime 이 [data-hud] 로 찾아 쓴다.
export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene((ctx) => setupMrp(ctx, c), {
    running,
    onReady,
    background: BG,
    fov: 38,
    exposure: 1.05,
  })
  const weeks = Array.from({ length: WEEKS }, (_, w) => w)

  return (
    <SceneHost bg={BG} film={false} label={c.aria}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
      <div className={s.hud} data-hud="root" data-locale={locale === 'en' ? 'en' : 'ko'}>
        <div className={s.tag} aria-hidden>
          <span className={s.tagDot} />
          <span className={s.tagTitle}>{c.title}</span>
        </div>

        <div className={s.hero} data-hud="hero" style={{ opacity: 0 }} aria-hidden>
          <div className={s.heroLabel}>{c.hero}</div>
          <div className={s.heroNum}>
            <span data-hud="heroNum" className={s.count}>
              0
            </span>
            <span className={s.unit}>{c.unitCase}</span>
          </div>
          <div className={s.heroSplit}>
            <span className={s.buy}>{c.buy}</span> <span data-hud="heroBuy">0</span>
            <span className={s.sep}>·</span>
            <span className={s.make}>{c.make}</span> <span data-hud="heroMake">0</span>
          </div>
          <div className={s.heroAmount}>
            {c.amount} <span data-hud="heroAmount" className={s.amountVal} />
            {c.money.unit}
          </div>
          <div className={s.risk} data-hud="risk" data-state="hot" style={{ opacity: 0 }}>
            <span className={s.riskDot} />
            <span data-hud="riskText" />
          </div>
        </div>

        {ITEMS.map((it, i) => (
          <div key={it.code} className={s.row} data-hud={`row-${i}`} style={{ opacity: 0 }} aria-hidden>
            <span className={s.code}>{it.code}</span>
            <span className={s.lt}>
              {c.lt} {it.lt}
              {c.week}
            </span>
          </div>
        ))}
        {ITEMS.map((it, i) => (
          <div key={it.code} className={s.short} data-hud={`short-${i}`} style={{ opacity: 0 }} aria-hidden />
        ))}
        {weeks.map((w) => (
          <div key={w} className={s.week} data-hud={`wk-${w}`} style={{ opacity: 0 }} aria-hidden>
            {c.week}
            {w + 1}
          </div>
        ))}
        {weeks.map((w) => (
          <div key={w} className={s.mpsVal} data-hud={`mps-${w}`} style={{ opacity: 0 }} aria-hidden />
        ))}

        <div className={s.ctl} data-hud="ctl" style={{ opacity: 0 }}>
          <span className={s.ctlLabel}>{c.mps}</span>
          <button type="button" className={s.btn} data-hud="prev" aria-label={c.prev}>
            ‹
          </button>
          <span className={s.ctlWeek} data-hud="ctlWeek" />
          <button type="button" className={s.btn} data-hud="next" aria-label={c.next}>
            ›
          </button>
          <button type="button" className={s.btn} data-hud="dec" aria-label={c.down}>
            −
          </button>
          <span className={s.ctlVal} data-hud="ctlVal" />
          <button type="button" className={s.btn} data-hud="inc" aria-label={c.up}>
            +
          </button>
          <button type="button" className={s.reset} data-hud="reset">
            {c.reset}
          </button>
        </div>

        <div className={s.legend} data-hud="legend" style={{ opacity: 0 }} aria-hidden>
          <span className={s.sw} data-c="buy" />
          {c.legend.buy}
          <span className={s.sw} data-c="make" />
          {c.legend.make}
          <span className={s.sw} data-c="poh" />
          {c.legend.poh}
          <span className={s.sw} data-c="ss" />
          {c.legend.ss}
        </div>
      </div>
    </SceneHost>
  )
}
