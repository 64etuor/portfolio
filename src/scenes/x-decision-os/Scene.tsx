'use client'

// Decision OS — 후보 결정이 게이트 · 스코어 · 상한을 지나 상위 3 만 원장 체인에 블록으로 붙는다.
// 얇은 셸: copy + three 하네스 + 정적 HUD(data-hud 훅). 움직임과 글자 값은 runtime 이 쓴다.

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { BG, CANDIDATES } from './data'
import { setupDecisionOs } from './runtime'
import s from './scene.module.css'

export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene((ctx) => setupDecisionOs(ctx, c), {
    running,
    onReady,
    background: BG,
    fov: 38,
    far: 80,
    bloom: { strength: 0.85, radius: 0.55, threshold: 0.6 },
  })

  return (
    <SceneHost bg={BG} film={false} label={c.aria}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
      <div className={s.frame}>
        <div className={s.hud} data-hud="root" data-locale={locale === 'en' ? 'en' : 'ko'} aria-hidden>
          <div className={s.title}>{c.title}</div>

          <div className={s.anchor} data-hud="stGate">
            <span className={s.stage}>{c.stages.gate}</span>
          </div>
          <div className={s.anchor} data-hud="stScore">
            <span className={s.stage}>{c.stages.score}</span>
          </div>
          <div className={s.anchor} data-hud="stCap">
            <span className={`${s.stage} ${s.stageCap}`}>{c.stages.cap}</span>
          </div>
          <div className={s.anchor} data-hud="stCut">
            <span className={s.stage}>{c.stages.cut}</span>
          </div>
          <div className={s.anchor} data-hud="stLedger">
            <span className={s.stage}>{c.stages.ledger}</span>
          </div>

          {CANDIDATES.map((cd, i) => (
            <div key={cd.id} className={s.anchor} data-hud={`tok${i}`}>
              <span className={s.tok} data-hud={`tokText${i}`}>
                {cd.id}
              </span>
            </div>
          ))}

          <div className={s.card} data-hud="tokenCard">
            <div className={s.cardHead}>
              <b data-hud="tcId" />
              <span data-hud="tcType" />
            </div>
            <div className={s.cardTitle} data-hud="tcTitle" />
            <dl className={s.cardRows}>
              <dt>{c.card.gate}</dt>
              <dd data-hud="tcGate" />
              <dt>{c.card.score}</dt>
              <dd data-hud="tcScore" />
              <dt>{c.card.mod}</dt>
              <dd data-hud="tcMod" />
              <dt>{c.card.cap}</dt>
              <dd data-hud="tcCap" />
              <dt>{c.card.rank}</dt>
              <dd data-hud="tcRank" />
              <dt>{c.card.result}</dt>
              <dd data-hud="tcResult" />
            </dl>
          </div>

          <div className={s.card} data-hud="blockCard">
            <div className={s.cardHead}>
              <b data-hud="bcId" />
              <span data-hud="bcState" />
            </div>
            <dl className={s.cardRows}>
              <dt>{c.card.node}</dt>
              <dd data-hud="bcNode" />
              <dt>{c.card.hash}</dt>
              <dd data-hud="bcHash" />
              <dt>{c.card.prev}</dt>
              <dd data-hud="bcPrev" />
            </dl>
          </div>

          <div className={s.metrics} data-hud="metrics">
            <div className={s.metric}>
              <span className={s.mLabel}>{c.metrics.candidates}</span>
              <span className={s.mValue} data-hud="m0" />
            </div>
            <div className={s.metric}>
              <span className={s.mLabel}>{c.metrics.blocked}</span>
              <span className={s.mValue} data-hud="m1" />
            </div>
            <div className={s.metric}>
              <span className={s.mLabel}>{c.metrics.capped}</span>
              <span className={s.mValue} data-hud="m2" />
            </div>
            <div className={`${s.metric} ${s.headline}`}>
              <span className={s.mLabel}>{c.metrics.committed}</span>
              <span className={s.mValue} data-hud="m3" />
            </div>
          </div>
        </div>

        <div className={s.controls}>
          <span className={s.hash}>
            {c.hashLabel} <b data-hud="hash" />
          </span>
          <button type="button" className={s.replay} data-hud="replay">
            ↻ {c.replay}
          </button>
          <span className={s.hint}>{c.hint}</span>
        </div>
      </div>
    </SceneHost>
  )
}
