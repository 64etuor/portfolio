'use client'

// x-cost 씬 — 운영경비 원가 탑을 원가 동인별로 분해해 낭비를 걷어내고 지수 100 → 15(−85%)로 재적층.
// 얇은 껍데기: copy + useThreeScene + 정적 HUD(data-hud). 연출은 runtime.ts.

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { BG, INDEX_BASE } from './data'
import { setupCost } from './runtime'
import s from './scene.module.css'

export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene((ctx) => setupCost(ctx, c), {
    running,
    onReady,
    background: BG,
    fov: 34,
    exposure: 1.05,
  })

  return (
    <SceneHost bg={BG} film={false} label={c.aria}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
      <div className={s.vignette} aria-hidden />
      <div className={s.hud} data-hud="root" aria-hidden>
        <div className={s.titleBox}>
          <div className={s.title}>{c.title}</div>
          <div className={s.sub}>{c.sub}</div>
          <ol className={s.phases}>
            {c.phases.map((p, i) => (
              <li key={p} data-phase={i} data-on={i === 0 ? '1' : '0'}>
                <span className={s.phaseNo}>{String(i + 1).padStart(2, '0')}</span>
                {p}
              </li>
            ))}
          </ol>
        </div>

        <div className={s.counterBox}>
          <div className={s.counterLabel}>{c.idxLabel}</div>
          <div className={s.idxRow}>
            <span className={s.idx} data-hud="idx" data-state="base">
              {INDEX_BASE}
            </span>
            <span className={s.idxOf}>/ {INDEX_BASE}</span>
          </div>
          <div className={s.hero} data-hud="hero">
            <div className={s.heroNum}>{c.hero}</div>
            <div className={s.heroNote}>{c.heroNote}</div>
          </div>
        </div>

        <div className={s.footnote}>{c.footnote}</div>

        {c.lines.map((ln) => (
          <div key={ln.nm} className={s.lbl} data-hud="lbl" data-on="0">
            <div className={s.lblIn}>
              <span className={s.lblNm}>{ln.nm}</span>
              <span className={s.lblVal} data-hud="val" />
              <span className={s.lblF}>{ln.f}</span>
              <span className={s.lblLever}>{ln.lever}</span>
            </div>
          </div>
        ))}
        <div className={`${s.lbl} ${s.rail}`} data-hud="railBase">
          <span />
        </div>
        <div className={`${s.lbl} ${s.rail} ${s.railAfter}`} data-hud="railAfter">
          <span />
        </div>
      </div>
    </SceneHost>
  )
}
