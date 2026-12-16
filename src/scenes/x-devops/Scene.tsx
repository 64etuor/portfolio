'use client'

// 인프라 · DevOps — 작은 팀의 프로덕션 플랫폼 디오라마. terraform 이 자원을 세우고, 롤링 배포 · AZ 장애(DB 페일오버) · 결함 배포 롤백을 사람 손 없이 견딘다.
// 얇은 껍데기: copy + useThreeScene + 정적 HUD(data-hud). 움직임은 전부 runtime.update(t).

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { TIMELINE } from './timeline'
import { COPY } from './copy'
import { BG, METRICS, TF } from './data'
import { FLEET } from './fleet'
import { setupDevops } from './runtime'
import s from './scene.module.css'

const SLOTS = Array.from({ length: FLEET.slots }, (_, i) => i)
const ROWS = [0, 1, 2, 3, 4]

export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene((ctx) => setupDevops(ctx, c), {
    running,
    holoStart: TIMELINE.firstAct,
    onReady,
    background: BG,
    fov: 36,
    exposure: 1.05,
  })

  return (
    <SceneHost bg={BG} film={false} label={c.aria}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />
      <div className={s.vignette} aria-hidden />
      <div className={s.hud} data-hud="root" data-busy="0">
        {/* ── 머리 ── */}
        <div className={s.head} data-hud="head" aria-hidden>
          <div className={s.title}>{c.title}</div>
          <div className={s.meta}>
            <span className={s.env}>{c.env}</span>
            <span>{c.meta}</span>
          </div>
        </div>

        {/* ── 막 레일 · 버튼 ── */}
        <div className={s.control} data-hud="control">
          <ol className={s.acts} aria-hidden>
            {c.acts.map((a, i) => (
              <li key={a} data-hud={`act${i}`} data-on="0">
                <i />
                {a}
              </li>
            ))}
          </ol>
          <div className={s.actions}>
            <button type="button" className={s.btn} data-k="deploy" data-hud="bDeploy" title={c.btnTitle.deploy}>
              <i aria-hidden />
              {c.btn.deploy}
            </button>
            <button type="button" className={s.btn} data-k="bad" data-hud="bBad" title={c.btnTitle.bad}>
              <i aria-hidden />
              {c.btn.bad}
            </button>
            <button type="button" className={s.btn} data-k="fail" data-hud="bFail" title={c.btnTitle.fail}>
              <i aria-hidden />
              {c.btn.fail}
            </button>
          </div>
        </div>

        {/* ── 박자 기록 ── */}
        <div className={s.log} data-hud="log" aria-hidden>
          {ROWS.map((i) => (
            <div key={i} className={s.row} data-hud={`row${i}`} data-on="0">
              <time data-hud={`rowT${i}`} />
              <span data-hud={`rowX${i}`} />
            </div>
          ))}
        </div>

        {/* ── 지표 ── */}
        <div className={s.metrics} data-hud="metrics" aria-hidden>
          <div className={s.tile} data-hud="p95Box" data-st="ok">
            <div className={s.tileHead}>{c.metrics.p95}</div>
            <div className={s.tileVal}>
              <b data-hud="p95" />
              <small>ms</small>
            </div>
            <div className={s.tileSub}>SLO {METRICS.p95Slo} ms</div>
          </div>
          <div className={s.tile} data-hud="errBox" data-st="ok">
            <div className={s.tileHead}>{c.metrics.err}</div>
            <div className={s.tileVal}>
              <b data-hud="err" />
              <small>%</small>
            </div>
            <div className={s.tileSub}>
              <span className={s.chip} data-hud="alarm" />
              &gt; {METRICS.errAlarm}%
            </div>
          </div>
          <div className={s.tile}>
            <div className={s.tileHead}>{c.metrics.budget}</div>
            <div className={s.tileVal}>
              <b data-hud="budget" />
              <small>% {c.metrics.budgetLeft}</small>
            </div>
            <div className={s.gauge}>
              <span data-hud="budgetBar" />
            </div>
            <div className={s.tileSub}>SLO {METRICS.slo}%</div>
          </div>
          <div className={`${s.tile} ${s.costTile}`}>
            <div className={s.tileHead}>{c.metrics.cost}</div>
            <div className={s.tileVal}>
              <b data-hud="cost" />
              <small>/ h</small>
            </div>
            <div className={s.gauge}>
              <span data-hud="costBar" />
            </div>
            <div className={s.tileSub} data-hud="costSub" />
          </div>
        </div>

        {/* ── 3D 앵커 라벨 ── */}
        <div className={`${s.anchor} ${s.minor}`} data-hud="region" aria-hidden>
          <span className={s.tagDim}>{c.labels.region}</span>
        </div>
        <div className={`${s.anchor} ${s.minor}`} data-hud="vpc" aria-hidden>
          <span className={s.tagUp}>{c.labels.vpc}</span>
        </div>
        {c.labels.azs.map((a, i) => (
          <div key={a} className={s.anchor} data-hud={`az${i}`} aria-hidden>
            <span className={s.az}>{a}</span>
          </div>
        ))}
        {c.labels.tiers.map((a, i) => (
          <div key={a} className={`${s.anchor} ${s.minor}`} data-hud={`tier${i}`} aria-hidden>
            <span className={s.tier}>{a}</span>
          </div>
        ))}
        <div className={s.anchor} data-hud="alb" aria-hidden>
          <span className={s.alb}>
            <b>{c.labels.alb}</b>
            <small data-hud="split" />
            <small className={s.minorText} data-hud="azSplit" />
          </span>
        </div>
        <div className={s.anchor} data-hud="nat" data-down="0" aria-hidden>
          <span className={s.nat}>
            <b>{c.labels.nat}</b>
            <small data-hud="natSub" />
          </span>
        </div>
        <div className={`${s.anchor} ${s.minor}`} data-hud="vpce" aria-hidden>
          <span className={s.tagUp}>{c.labels.vpce}</span>
        </div>
        <div className={s.anchor} data-hud="legacy" aria-hidden>
          <span className={s.legacy}>{c.labels.legacy}</span>
        </div>
        {c.labels.alarms.map((a, i) => (
          <div key={a} className={s.anchor} data-hud={`alarmL${i}`} data-on="0" aria-hidden>
            <span className={s.alarmTag}>{a}</span>
          </div>
        ))}
        {[0, 1].map((i) => (
          <div key={i} className={s.anchor} data-hud={`db${i}`} data-role="standby" aria-hidden>
            <span className={s.db}>
              <b>RDS</b>
              <small data-hud={`dbr${i}`} />
            </span>
          </div>
        ))}
        {c.labels.ci.map((a, i) => (
          <div key={a} className={s.anchor} data-hud={`ci${i}`} data-st="q" aria-hidden>
            <span className={s.ci}>
              {a}
              {i === c.labels.ci.length - 1 && <small className={s.minorText}>{c.labels.migrate}</small>}
            </span>
          </div>
        ))}
        <div className={s.anchor} data-hud="reg" aria-hidden>
          <span className={s.tagUp}>{c.labels.registry}</span>
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={s.anchor} data-hud={`img${i}`} data-bad="0" aria-hidden>
            <span className={s.img} data-hud={`imgT${i}`} />
          </div>
        ))}
        {SLOTS.map((i) => (
          <div key={i} className={s.anchor} data-hud={`slot${i}`} aria-hidden>
            <span className={s.task}>
              <b data-hud={`slotR${i}`} />
              <small data-hud={`slotS${i}`} />
            </span>
          </div>
        ))}
        {c.tf.lines.map((line, i) => (
          <div key={line} className={s.anchor} data-hud={`tf${i}`} aria-hidden>
            <span className={s.tf} data-op={TF[i].op}>
              <i>{TF[i].op}</i>
              {line}
            </span>
          </div>
        ))}
      </div>
    </SceneHost>
  )
}
