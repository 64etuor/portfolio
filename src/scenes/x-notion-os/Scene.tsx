'use client'

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { TIMELINE } from './timeline'
import { BG, SUBSYSTEMS } from './data'
import { setupNotionOs } from './runtime'
import s from './scene.module.css'

// Notion 조직 운영 OS — 흩어진 문서가 단일 정본 코어로 모이고, 7개 하위 시스템이 궤도를 돌며 작업이 링크를 따라 흐른다.
export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene((ctx) => setupNotionOs(ctx, c), {
    running,
    holoStart: TIMELINE.labels.start,
    onReady,
    background: BG,
    fov: 38,
    bloom: { strength: 0.9, radius: 0.55, threshold: 0.4 },
  })

  return (
    <SceneHost bg={BG} film={false} label={c.aria}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
      <div className={s.hud} data-hud="root" data-locale={locale === 'en' ? 'en' : 'ko'}>
        <div className={s.head}>
          <div className={s.title}>{c.title}</div>
        </div>

        <div className={s.anchor} data-hud="scattered" aria-hidden>
          <span className={s.scattered}>{c.scattered}</span>
        </div>
        <div className={s.anchor} data-hud="core" aria-hidden>
          <span className={s.core}>{c.core}</span>
        </div>

        {c.modules.map((m, i) => (
          <button key={i} type="button" className={`${s.anchor} ${s.mod}`} data-hud="mod" data-i={i} data-on="0">
            <span className={s.modName}>
              <i>0{i + 1}</i>
              {m.name}
            </span>
            <span className={s.keys}>
              {m.keys.map((k, j) => (
                <span key={j}>{k}</span>
              ))}
            </span>
          </button>
        ))}

        <div className={s.hero} data-hud="hero" aria-hidden>
          <div className={s.heroRow}>
            <span className={s.heroNum}>{SUBSYSTEMS}</span>
            <span className={s.heroUnit}>{c.heroUnit}</span>
          </div>
          <small>{c.heroSub}</small>
        </div>
        <div className={s.hint} data-hud="hint" aria-hidden>
          {c.hint}
        </div>
      </div>
    </SceneHost>
  )
}
