'use client'

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { AGENTS, BG, STAGE_X, UNAPPROVED_WRITES } from './data'
import { setupBoule } from './runtime'
import s from './scene.module.css'

// Boule — 권한 봉투 안의 에이전트, readiness 게이트, 봉투 밖 쓰기는 fail-closed latch → 사람 승인, 모든 행동은 감사 로그로.
export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene((ctx) => setupBoule(ctx, c), {
    running,
    onReady,
    background: BG,
    fov: 40,
    far: 120,
    bloom: { strength: 0.5, radius: 0.5, threshold: 0.72 },
  })

  return (
    <SceneHost bg={BG} film={false} label={c.aria}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
      <div className={s.hud} data-hud="root" data-locale={locale === 'en' ? 'en' : 'ko'} aria-hidden>
        <div className={s.head}>
          <div className={s.title}>{c.title}</div>
          <dl className={s.status}>
            <dt>{c.status.envelope}</dt>
            <dd data-hud="envState">{c.envState.closed}</dd>
            <dt>{c.status.ticker}</dt>
            <dd data-hud="tickerState">{c.tickerState.on}</dd>
            <dt>{c.status.latch}</dt>
            <dd data-hud="latchState">{c.latchState.armed}</dd>
          </dl>
        </div>

        <div className={s.hero} data-hud="hero" style={{ opacity: 0.25 }}>
          <div className={s.heroLabel}>{c.hero.label}</div>
          <div className={s.heroNum}>
            {UNAPPROVED_WRITES}
            {c.hero.unit ? <small>{c.hero.unit}</small> : null}
          </div>
          <div className={s.tally}>
            <span>
              {c.tally.blocked} <b data-hud="nBlocked">0</b>
            </span>
            <span>
              {c.tally.approved} <b data-hud="nApproved">0</b>
            </span>
            <span>
              {c.tally.audit} <b data-hud="nAudit">—</b>
            </span>
          </div>
          <div className={s.bounds}>{c.bounds}</div>
        </div>

        {STAGE_X.map((_, i) => (
          <div key={i} className={s.anchor} data-hud={`stage${i}`}>
            <span className={s.stage}>{c.stages[i]}</span>
          </div>
        ))}
        <div className={s.anchor} data-hud="gate">
          <span className={s.gate}>{c.gate}</span>
        </div>
        {AGENTS.map((_, i) => (
          <div key={i} className={s.anchor} data-hud={`agent${i}`}>
            <span className={s.agent}>{c.agents[i]}</span>
          </div>
        ))}
        <div className={s.anchor} data-hud="human">
          <span className={s.human}>{c.human}</span>
        </div>
        <div className={s.anchor} data-hud="approveHint">
          <span className={s.hint}>{c.approveHint}</span>
        </div>
        <div className={s.anchor} data-hud="ledger">
          <span className={s.ledger}>{c.ledger}</span>
        </div>
        <div className={s.anchor} data-hud="breach">
          <span className={s.breach} data-hud="breachText" />
        </div>
        <div className={s.anchor} data-hud="kill">
          <span className={s.kill} data-hud="killText">
            {c.kill.idle}
          </span>
        </div>
      </div>
    </SceneHost>
  )
}
