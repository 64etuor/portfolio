'use client'

// 기술 시뮬레이션 — 화면 전체를 무대로 쓰고 조작계와 단위만 가장자리에 둔다.
import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { tr, useCopy } from '../_host/copy'
import { catalogEntry } from '../catalog'
import { LABS, labels, simulation, autoplay, type LabId } from './copy'
import { BG } from './data'
import { setup } from './runtime'
import s from './scene.module.css'

export function createLab(id: LabId) {
  return function Lab({ locale = 'ko', running = true, onReady }: SceneProps) {
    const copy = useCopy(LABS[id], locale)
    const words = useCopy(labels[id], locale)
    const entry = catalogEntry('x-lab-' + id)
    const title = entry ? tr(entry.title, locale) : copy.tech
    const ref = useThreeScene((ctx) => setup(ctx, id, words), { running, onReady, background: BG, fov: 36, exposure: 1, bloom: { strength: 0.32, radius: 0.26, threshold: 0.97 } })
    return (
      <SceneHost bg={BG} film={false} label={title} className={s.lab}>
        <div className={s.stage} ref={ref} />
        <div className={s.vignette} />
        <header>
          <h2>{title}</h2>
          <span>
            {copy.tech}　/　{tr(simulation, locale)}
          </span>
        </header>
        <div className={s.steps}>
          {[...copy.steps, tr(autoplay, locale)].map((step, i) => (
            <button key={step} type="button" disabled aria-pressed={i === 3}>
              <b aria-hidden>{i === 3 ? '↻' : '0' + (i + 1)}</b>
              {step}
            </button>
          ))}
        </div>
        <footer>
          <output aria-live="off" />
          <p>{copy.caption}</p>
          <div className={s.track}>
            <div data-rail="" />
          </div>
        </footer>
      </SceneHost>
    )
  }
}
