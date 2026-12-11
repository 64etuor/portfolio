'use client'

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { BG, METRICS, PART_COUNT } from './data'
import { setupHwDesign } from './runtime'
import s from './scene.module.css'

// 키오스크 HW 기구 설계 — 조립 ↔ 분해 도면 위에 부품 · 브래킷 · 체결 나사 · 외형 치수 · 콜아웃.
export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene(setupHwDesign, {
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
          <div className={s.heroLabel}>{c.hero}</div>
          <div className={s.hero}>{PART_COUNT}</div>
        </div>

        <div className={s.stats} data-hud="stats" aria-hidden>
          {c.stats.map((label, i) => (
            <div key={label} className={s.statRow}>
              <span className={s.statLabel}>{label}</span>
              <span className={s.statVal}>
                {METRICS[i]}
                {c.units[i]}
              </span>
            </div>
          ))}
        </div>

        {c.callouts.map((text, i) => (
          <div key={text} className={s.callout} data-hud="callout" aria-hidden>
            <span>
              <i>{String(i + 1).padStart(2, '0')}</i>
              <b>{text}</b>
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
          <div className={s.hint} aria-hidden>
            {c.hint}
          </div>
        </div>
      </div>
    </SceneHost>
  )
}
