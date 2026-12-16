'use client'

import { useRef } from 'react'
import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { T } from './data'
import { COPY } from './copy'
import { BG, setupScene } from './runtime'
import s from './scene.module.css'

// 공정 데이터 관리 시스템 — 흩어진 엑셀 시트가 나선으로 모여 DB 슬랩이 되고, 검증되고, 대시보드로 올라간다.
export default function Scene({ running = true, onReady, locale }: SceneProps) {
  const t = useCopy(COPY, locale)
  const hudRef = useRef<HTMLDivElement | null>(null)
  const ref = useThreeScene((ctx) => setupScene(ctx, () => hudRef.current, t), {
    running,
    holoStart: T.dash,
    onReady,
    background: BG,
    fov: 38,
    bloom: { strength: 0.85, radius: 0.5, threshold: 0.55 },
  })
  return (
    <SceneHost bg={BG} film={false} label={t.aria}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
      <div ref={hudRef} className={s.hud} data-locale={locale === 'en' ? 'en' : 'ko'} aria-hidden>
        <div className={s.tag}>
          <span className={s.tagDot} />
          <span className={s.tagTitle}>{t.project}</span>
        </div>

        <div data-k="hero" className={s.hero} style={{ opacity: 0 }}>
          <div className={s.heroRow}>
            <svg className={s.dial} viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="44" className={s.dialBase} />
              <circle cx="50" cy="50" r="44" className={s.dialArc} data-k="arc" pathLength={1} />
            </svg>
            <div className={s.heroNum}>
              <span className={s.minus}>−</span>
              <span data-k="count" className={s.count} />
              <span className={s.unit}>{t.unit}</span>
            </div>
          </div>
          <div className={s.heroLabel}>
            {t.heroLabel} <span className={s.heroNote}>· {t.heroNote}</span>
          </div>
          <div data-k="st" className={s.st} style={{ opacity: 0 }}>
            <span className={s.stVal}>{t.st}</span>
          </div>
          <div data-k="award" className={s.award} style={{ opacity: 0 }}>
            {t.award}
          </div>
        </div>

        {t.slabs.map((label, i) => (
          <div key={i} data-k={`slab${i}`} className={s.slabLabel} style={{ opacity: 0 }}>
            <span>{label}</span>
          </div>
        ))}
        <div data-k="gateway" className={s.gateway} style={{ opacity: 0 }}>
          {t.gateway}
        </div>
      </div>
    </SceneHost>
  )
}
