'use client'

import type { CSSProperties } from 'react'
import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { CARD, METRICS, PALETTE, SOURCES, SURFACES } from './data'
import { setupKip } from './runtime'
import s from './scene.module.css'

// KIP — 질의 → retrieval service → 표 청크 → 답변 문장마다 원문 위치.
export default function Scene({ running = true, onReady, locale }: SceneProps) {
  const t = useCopy(COPY, locale)
  const ref = useThreeScene(setupKip, {
    running,
    onReady,
    background: PALETTE.bg,
    fov: 40,
    far: 120,
    bloom: { strength: 0.95, radius: 0.6, threshold: 0.62 },
  })

  return (
    <SceneHost bg={PALETTE.bg} film={false} label={t.aria}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
      <div className={s.hud} data-hud data-locale={locale === 'en' ? 'en' : 'ko'} aria-hidden>
        <div className={s.title}>
          <div className={s.kicker}>{t.title}</div>
        </div>

        <div className={s.query}>
          <span className={s.qLabel}>{t.queryLabel} ›</span>
          <span className={s.qText} data-k="query" data-full={t.query} />
          <span className={s.caret} />
          {t.queryGloss ? (
            <span className={s.gloss} data-k="gloss">
              {t.queryGloss}
            </span>
          ) : null}
        </div>

        {SURFACES.map((sf, k) => (
          <div key={sf.key} className={s.anchor} data-k={`surf${k}`}>
            <span className={s.surf}>{t.surfaces[k]}</span>
          </div>
        ))}
        <div className={s.anchor} data-k="core">
          <span className={s.coreLabel}>
            <b>{t.core}</b>
          </span>
        </div>
        <div className={s.anchor} data-k="tableTag">
          <span className={s.tableTag}>{t.tableTag}</span>
        </div>
        {SOURCES.map((src, i) => (
          <div key={src.id} className={s.anchor} data-k={`loc${i}`}>
            <span
              className={[s.loc, src.label.up ? s.locUp : '', src.label.left ? s.locLeft : ''].join(' ')}
              style={{ '--c': src.color } as CSSProperties}
            >
              <em>[{i + 1}]</em> {t.locators[i]}
            </span>
          </div>
        ))}

        <div className={s.card} data-k="card">
          <div className={s.cardHead}>
            <span>{t.cardHead}</span>
            <span className={s.cardMeta}>{t.cardMeta}</span>
          </div>
          {t.claims.map((c, i) => (
            <div
              key={i}
              className={s.claim}
              data-k={`claim${i}`}
              style={
                {
                  top: `${CARD.claimV[i] * 100}%`,
                  '--c': SOURCES[i].color,
                } as CSSProperties
              }
            >
              <em>[{i + 1}]</em>
              <span>{c}</span>
            </div>
          ))}
        </div>

        <div className={s.metrics} data-k="metrics">
          {METRICS.map((m, i) => (
            <div key={i} className={m.headline ? `${s.metric} ${s.headline}` : s.metric}>
              <span className={s.mLabel}>{t.metrics[i].label}</span>
              <span className={s.mValue}>
                <span data-k={`m${i}`}>—</span>
                {t.metrics[i].note ? <small>{t.metrics[i].note}</small> : null}
              </span>
            </div>
          ))}
        </div>
      </div>
    </SceneHost>
  )
}
