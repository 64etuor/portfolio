'use client'

import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { BG, LINES, POINTS, PROG } from './data'
import { linePoint } from './model'
import { setupRobotTeach } from './runtime'
import s from './scene.module.css'

// 6축 로봇 스팟 용접 티칭 — 교시점 P[1]~P[5] 를 관절 보간으로 잇고 P[2]~P[4] 에서 스팟. 점 클릭 = 조그.
export default function Scene({ running = true, onReady, locale = 'ko' }: SceneProps) {
  const c = useCopy(COPY, locale)
  const ref = useThreeScene((ctx) => setupRobotTeach(ctx, c), {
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
      <div className={s.hud} data-hud="root">
        <div className={s.titleBox} aria-hidden>
          <div className={s.title}>{c.title}</div>
          <div className={s.sub}>{PROG.tag}</div>
        </div>

        <div className={s.panel} data-hud="panel">
          <div className={s.progHead}>{PROG.name}</div>
          <ol className={s.prog}>
            {LINES.map((code, i) => {
              const pt = linePoint(i)
              const note = c.lines[i]
              const body = (
                <>
                  <span className={s.ln}>{String(i + 1).padStart(2, ' ')}:</span>
                  <span className={s.code}>{code}</span>
                  {note ? <span className={s.cm}>; {note}</span> : null}
                </>
              )
              return (
                <li key={i} data-line={i} data-on="0">
                  {pt >= 0 ? (
                    <button type="button" className={s.lineBtn} data-pt={pt}>
                      {body}
                    </button>
                  ) : (
                    <span className={s.lineBtn}>{body}</span>
                  )}
                </li>
              )
            })}
          </ol>
          <div className={s.keys}>
            <span className={s.mode} data-hud="mode" data-state="auto">
              {c.mode.auto}
            </span>
            <button type="button" className={s.key} data-step="-1">
              {c.bwd}
            </button>
            <button type="button" className={s.key} data-step="1">
              {c.fwd}
            </button>
          </div>
          <div className={s.hint}>{c.jog}</div>
        </div>

        <div className={s.heroBox} data-hud="heroBox" aria-hidden>
          <div className={s.heroLabel}>
            {c.pointLabel}
            <span className={s.phase} data-hud="phase" data-state="idle" />
          </div>
          <div className={s.hero} data-hud="hero">
            {POINTS[0].id}
          </div>
          <div className={s.heroSub} data-hud="heroSub" />
          <div className={s.joints}>
            {POINTS.map((_, i) => (
              <span key={i} data-hud={`j${i}`} />
            ))}
          </div>
          <div className={s.tcp} data-hud="tcp" />
        </div>

        {POINTS.map((p, i) => (
          <div key={p.id} className={s.chip} data-hud={`pt${i}`} data-kind={p.kind} data-on="0" aria-hidden>
            <span>{p.id}</span>
          </div>
        ))}
      </div>
    </SceneHost>
  )
}
