'use client'

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { BG, PART_COUNT } from './data'
import { setupHwDesign } from './runtime'
import s from './scene.module.css'

// 키오스크 HW 기구 설계 — 분해도 위에서 프로토 브래킷 6개가 판금 프레임 하나로, 부품 23 → 14(양산 목표).
export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene((ctx) => setupHwDesign(ctx, c), {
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
      <div className={s.hud}>
        <div className={s.titleBox} aria-hidden>
          <div className={s.title}>{c.title}</div>
          <div className={s.spec}>{c.spec}</div>
        </div>

        <div className={s.heroBox} aria-hidden>
          <div className={s.heroLabel} data-hud="heroLabel">
            {c.hero.proto}
          </div>
          <div className={s.hero} data-hud="hero" data-state="proto">
            {PART_COUNT[0]}
          </div>
          <div className={s.heroFrom} data-hud="heroFrom">
            {c.heroFrom} {PART_COUNT[0]}
          </div>
        </div>

        <div className={s.stats} data-hud="stats" aria-hidden>
          {c.stats.map((label) => (
            <div key={label} className={s.statRow}>
              <span className={s.statLabel}>{label}</span>
              <span className={s.statVal} data-hud="statVal" />
            </div>
          ))}
        </div>

        {c.callouts.map((co, i) => (
          <div key={co.proto} className={s.callout} data-hud="callout" aria-hidden>
            <span>
              <i>{String(i + 1).padStart(2, '0')}</i>
              <b data-hud="calloutText">{co.proto}</b>
            </span>
          </div>
        ))}
        <div className={s.dim} data-hud="dimH" aria-hidden />
        <div className={s.dim} data-hud="dimW" aria-hidden />
        <div className={s.dim} data-hud="dimD" aria-hidden />

        <div className={s.controls}>
          <div className={s.seg} role="group">
            <button type="button" data-act="explode" data-v="0" aria-pressed="true">
              {c.view.assembled}
            </button>
            <button type="button" data-act="explode" data-v="1" aria-pressed="false">
              {c.view.exploded}
            </button>
          </div>
          <div className={s.seg} role="group">
            <button type="button" data-act="prod" data-v="0" aria-pressed="true">
              {c.stage.proto}
              <small>{c.stage.protoDate}</small>
            </button>
            <button type="button" data-act="prod" data-v="1" aria-pressed="false">
              {c.stage.prod}
              <small>{c.stage.prodDate}</small>
            </button>
          </div>
          <div className={s.hint} aria-hidden>
            {c.hint}
          </div>
        </div>
      </div>
    </SceneHost>
  )
}
