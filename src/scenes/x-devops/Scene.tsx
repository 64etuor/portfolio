'use client'

// 인프라 · DevOps — 커밋 하나가 CI 게이트 → terraform plan → ECS 롤링 배포(az-a · az-b)로 흘러가는 동안 요청 리본은 끊기지 않는다.
// 얇은 껍데기: copy + useThreeScene + 정적 HUD(data-hud). 움직임은 전부 runtime.update(t).

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { BG, COST, METRICS } from './data'
import { LAYOUT } from './build'
import { SPARK, setupDevops } from './runtime'
import s from './scene.module.css'

const POOL = Array.from({ length: LAYOUT.pool }, (_, i) => i)

export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene((ctx) => setupDevops(ctx, c), {
    running,
    onReady,
    background: BG,
    fov: 38,
    exposure: 1.05,
  })
  const pct = (v: number) => `${(v / COST.budget) * 100}%`
  const errY = SPARK.h - 2 - (METRICS.errAlarm / METRICS.errMax) * (SPARK.h - 6)
  const sloY = SPARK.h - 2 - (METRICS.p95Slo / METRICS.p95Max) * (SPARK.h - 6)

  return (
    <SceneHost bg={BG} film={false} label={c.aria}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
      <div className={s.vignette} aria-hidden />
      <div className={s.hud} data-hud="root" data-locale={locale === 'en' ? 'en' : 'ko'}>
        {/* ── 머리 ── */}
        <div className={s.top} data-hud="top">
          <div className={s.titleBox}>
            <div className={s.title}>{c.title}</div>
            <div className={s.meta}>
              <span className={s.env}>{c.env}</span>
              <span>{c.meta.runtime}</span>
              <i />
              <span>{c.meta.iac}</span>
              <i />
              <span>{c.meta.stack}</span>
            </div>
            <div className={s.before}>{c.meta.before}</div>
          </div>
          <div className={s.runBox}>
            <div className={s.runRow}>
              <b>{c.pipeline.title}</b>
              <span className={s.dim} data-hud="runNo" />
              <span className={s.sha} data-hud="sha" />
              <span className={s.branch}>{c.pipeline.branch}</span>
              <span className={s.elapsed} data-hud="elapsed" />
              <span className={s.runSt} data-hud="runSt" />
            </div>
            <div className={s.msg} data-hud="msg" />
            <div className={s.actions}>
              <button type="button" className={s.btn} data-k="kill" data-hud="kill" title={c.killTitle}>
                <i aria-hidden />
                {c.kill}
              </button>
              <button type="button" className={s.btn} data-k="deploy" data-hud="deploy">
                <i aria-hidden />
                {c.deploy}
              </button>
            </div>
          </div>
        </div>

        {/* ── 3D 앵커 라벨 ── */}
        {c.stages.map((name, i) => (
          <div key={name} className={s.anchor} data-hud={`g${i}`}>
            <span className={s.gate}>
              <b>{name}</b>
              <small data-hud={`gd${i}`} />
              <em data-hud={`gt${i}`} />
            </span>
          </div>
        ))}
        {c.ecs.azs.map((az, i) => (
          <div key={az} className={s.anchor} data-hud={`az${i}`}>
            <span className={s.az}>
              <b>{az}</b>
              {c.ecs.desired}
            </span>
          </div>
        ))}
        {POOL.map((i) => (
          <div key={i} className={s.anchor} data-hud={`tl${i}`}>
            <span className={s.task}>
              <b data-hud={`tlr${i}`} />
              <small data-hud={`tls${i}`} />
            </span>
          </div>
        ))}

        {/* ── 바닥 띠: terraform · 요청 · 지표 ── */}
        <div className={s.bottom} data-hud="bottom">
          <div className={s.tf} data-hud="tf">
            {c.tf.lines.map(([k], i) => (
              <div key={i} className={s.ln} data-k={k} data-hud={`tf${i}`} data-on="0" />
            ))}
            <div className={s.ln} data-k="ok" data-hud="tfApply" data-on="0">
              {c.tf.apply}
            </div>
          </div>

          <div className={s.req}>
            <div className={s.ecsRow}>
              <span>{c.ecs.svc}</span>
              <span className={s.revs} data-hud="revs" />
              <span className={s.state} data-hud="state" />
            </div>
            <div className={s.reqLabel}>{c.req.title}</div>
            <div className={s.reqVal}>100.00%</div>
            <div className={s.kv}>
              <span>{c.req.failed}</span>
              <b className={s.zero}>0</b>
              <i />
              <span>{c.req.served}</span>
              <b data-hud="served" />
            </div>
            <div className={s.traffic}>
              <span className={s.trLabel}>{c.req.traffic}</span>
              <span className={s.trBar}>
                <span className={s.trNew} data-hud="trNew">
                  <em data-hud="trNewT" />
                </span>
                <span className={s.trOld} data-hud="trOld">
                  <em data-hud="trOldT" />
                </span>
              </span>
            </div>
            <div className={s.strategy}>{c.ecs.strategy}</div>
          </div>

          <div className={s.obs}>
            <div className={s.tile}>
              <div className={s.tileHead}>
                <span>{c.obs.err}</span>
                <span className={s.src}>{c.obs.sentry}</span>
              </div>
              <div className={s.tileVal}>
                <span data-hud="err" />
                <small>%</small>
              </div>
              <svg className={s.spark} width={SPARK.w} height={SPARK.h} aria-hidden>
                <line className={s.alarmLine} x1={0} x2={SPARK.w} y1={errY} y2={errY} />
                <path className={s.sparkLine} data-hud="errPath" />
              </svg>
            </div>
            <div className={s.tile}>
              <div className={s.tileHead}>
                <span>{c.obs.p95}</span>
                <span className={s.src}>{c.obs.cw}</span>
              </div>
              <div className={s.tileVal}>
                <span data-hud="p95" />
                <small>ms</small>
              </div>
              <svg className={s.spark} width={SPARK.w} height={SPARK.h} aria-hidden>
                <line className={s.alarmLine} x1={0} x2={SPARK.w} y1={sloY} y2={sloY} />
                <path className={s.sparkLine} data-hud="p95Path" />
              </svg>
            </div>
            <div className={`${s.tile} ${s.cost}`}>
              <div className={s.tileHead}>
                <span>{c.obs.cost}</span>
                <span className={s.src}>{c.obs.budgets}</span>
              </div>
              <div className={s.tileVal}>
                ${COST.mtd}
                <small>
                  / ${COST.budget} {c.obs.budget}
                </small>
              </div>
              <div className={s.budget}>
                <span className={s.bForecast} style={{ width: pct(COST.forecast) }} />
                <span className={s.bMtd} style={{ width: pct(COST.mtd) }} />
                <span className={s.bAlarm} style={{ left: `${COST.alarm * 100}%` }}>
                  <em>
                    {c.obs.alarm} {COST.alarm * 100}%
                  </em>
                </span>
              </div>
              <div className={s.fc}>
                {c.obs.forecast} ${COST.forecast}
              </div>
            </div>
            <div className={s.tile}>
              <div className={s.tileHead}>
                <span>{c.obs.deploys}</span>
                <span className={s.src}>ECS</span>
              </div>
              <div className={s.tileVal}>
                <span data-hud="deploys" />
              </div>
              <div className={s.fc}>{c.obs.downtime}</div>
            </div>
          </div>
        </div>
      </div>
    </SceneHost>
  )
}
