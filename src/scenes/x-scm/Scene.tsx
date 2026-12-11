'use client'

// 창고물류 이관 개선 TF — 제조창고의 정체 재고가 ERP 이관 컨베이어를 타고 영업창고 · 출하로 흐르며 재고회전율 +17%.
// 정적 HUD 만 둔다. 움직이는 값 · 토글 · 드래그는 runtime 이 [data-hud] 로 찾아 다룬다.

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { BG, TURNOVER_PCT } from './data'
import { setupScm } from './runtime'
import s from './scene.module.css'

export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene((ctx) => setupScm(ctx, c), {
    running,
    onReady,
    background: BG,
    fov: 36,
    exposure: 1.05,
    bloom: { strength: 0.8, radius: 0.5, threshold: 0.52 },
  })

  return (
    <SceneHost bg={BG} film={false} label={c.aria}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
      <div className={s.hud} data-hud="root" data-locale={locale === 'en' ? 'en' : 'ko'}>
        <div aria-hidden>
          <div className={s.anchor} data-hud="mfg">
            <div className={s.tag}>
              <span className={s.name}>{c.mfg}</span>
              <span className={s.countRow}>
                <span className={s.count} data-hud="mfg-count">
                  46
                </span>
                <span className={s.unit}>{c.unit}</span>
                <span className={s.states}>
                  <span className={s.warn} data-hud="mfg-over">
                    {c.over}
                  </span>
                  <span className={s.ok} data-hud="mfg-ok">
                    {c.ok}
                  </span>
                </span>
              </span>
            </div>
          </div>
          <div className={s.anchor} data-hud="sales">
            <div className={s.tag}>
              <span className={s.name}>{c.sales}</span>
              <span className={s.countRow}>
                <span className={s.count} data-hud="sales-count">
                  4
                </span>
                <span className={s.unit}>{c.unit}</span>
                <span className={s.states}>
                  <span className={s.alert} data-hud="sales-short">
                    {c.short}
                  </span>
                  <span className={s.ok} data-hud="sales-ok">
                    {c.ok}
                  </span>
                </span>
              </span>
            </div>
          </div>
          <div className={s.anchor} data-hud="xfer">
            <div className={s.xfer}>
              <span className={s.warnText} data-hud="xfer-manual">
                {c.xferManual}
              </span>
              <span className={s.okText} data-hud="xfer-erp">
                {c.xferErp}
              </span>
            </div>
          </div>
          <div className={s.anchor} data-hud="zone">
            <span className={s.zone}>{c.zone}</span>
          </div>

          <header className={s.head} data-hud="title">
            <div className={s.title}>{c.title}</div>
          </header>

          <div className={s.hero} data-hud="hero">
            <div className={s.heroLabel}>{c.heroLabel}</div>
            <div className={s.heroNum}>
              <span data-hud="hero-num">+{TURNOVER_PCT}</span>
              <span className={s.heroPct}>%</span>
            </div>
            <div className={s.heroSub}>{c.heroSub}</div>
          </div>

          <div className={s.foot}>{c.foot}</div>
        </div>

        <div className={s.toggle} data-hud="toggle" data-mode="before" role="group" aria-label={c.toggle}>
          <button type="button" className={s.btn} data-hud="before" aria-pressed="true">
            {c.before}
          </button>
          <button type="button" className={s.btn} data-hud="after" aria-pressed="false">
            {c.after}
          </button>
        </div>
      </div>
    </SceneHost>
  )
}
