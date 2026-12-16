'use client'

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { TIMELINE } from './timeline'
import { COPY } from './copy'
import { BG, DOMAINS } from './data'
import { buildModel } from './model'
import { setupDbModel } from './runtime'
import s from './scene.module.css'

// DB 모델링 — 흩어진 엑셀 시트의 중복 컬럼이 26 테이블 정규화 스키마로 모이고 FK(1:N)로 이어진다. 테이블 호버/클릭 → 관계 · 키 컬럼.
// HUD 는 정적 JSX + data-hud 훅만. 움직임은 runtime 이 쓴다.
const MODEL = buildModel()

export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene((ctx) => setupDbModel(ctx, c), {
    running,
    holoStart: TIMELINE.hero[0],
    onReady,
    background: BG,
    fov: 36,
    bloom: { strength: 0.85, radius: 0.55, threshold: 0.5 },
  })

  return (
    <SceneHost bg={BG} film={false} label={c.aria}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
      <div className={s.hud} data-hud="root" data-locale={locale === 'en' ? 'en' : 'ko'} aria-hidden>
        <div className={s.head}>
          <div className={s.title}>{c.title}</div>
          <div className={s.engine}>{c.engine}</div>
        </div>

        <div className={s.hero} data-hud="hero">
          <div className={s.heroNum}>
            <span data-hud="count">0</span>
            <span className={s.heroUnit}>{c.heroUnit}</span>
          </div>
          <div className={s.heroSub}>
            {c.fk} {MODEL.relations.length} · {c.domainsLabel} {DOMAINS.length}
          </div>
        </div>

        <div className={s.anchor} data-hud="dup">
          <span className={s.dup}>
            <em>{c.dup}</em>
            <b>×{MODEL.dupCount}</b>
          </span>
        </div>

        {c.sheets.map((name, i) => (
          <div key={name} className={s.anchor} data-hud={`sheet${i}`}>
            <span className={s.sheet}>{name}</span>
          </div>
        ))}

        {c.domains.map((name, i) => (
          <div key={name} className={s.anchor} data-hud={`domain${i}`}>
            <span className={s.domain}>{name}</span>
          </div>
        ))}

        {MODEL.tables.map((t) => (
          <div key={t.name} className={`${s.anchor} ${s.tableAnchor}`} data-hud={`tl${t.index}`}>
            <span className={s.tableLabel}>{t.name}</span>
          </div>
        ))}

        {MODEL.tables.map((t) => (
          <div key={t.name} className={s.anchor} data-hud={`panel${t.index}`}>
            <div className={s.panel}>
              <div className={s.panelHead}>
                <b>{t.name}</b>
                <span>
                  {t.cols.length} {c.cols} · {c.refs} {MODEL.refCount[t.index]}
                </span>
              </div>
              <ul className={s.cols}>
                {t.cols.map((col) => (
                  <li key={col.name} data-key={col.pk ? 'pk' : col.fk >= 0 ? 'fk' : undefined}>
                    <i>{col.pk ? 'PK' : col.fk >= 0 ? 'FK' : ''}</i>
                    <span>{col.name}</span>
                    {col.fk >= 0 && <small>→ {col.fkName}</small>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}

        <div className={s.hint} data-hud="hint">
          {c.hint}
        </div>
      </div>
    </SceneHost>
  )
}
