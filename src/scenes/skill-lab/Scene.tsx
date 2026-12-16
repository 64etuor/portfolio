'use client'

// 홀로그램은 자동으로 순환하고, 단독 장면에서는 단계별로 멈춰 비교할 수 있다.
import { sfx } from '@/lib/sfx'
import { useRef, useState } from 'react'
import { SceneHost } from '../_host/SceneHost'
import { useSceneCanvas } from '../_host/useSceneCanvas'
import { useSceneReady } from '../_host/useSceneReady'
import type { SceneProps } from '../_host/types'
import { tr, useCopy } from '../_host/copy'
import { catalogEntry } from '../catalog'
import { LABS, labels, simulation, autoplay, type LabId } from './copy'
import { draw } from './draw'
import styles from './scene.module.css'

export function createLab(id: LabId) {
  return function Lab({ locale = 'ko', running = true, onReady }: SceneProps) {
    useSceneReady(onReady)
    const [step, setStep] = useState<number | null>(null)
    const copy = useCopy(LABS[id], locale)
    const sound = useRef(false)
    function select(next: number | null) {
      if (id === 'av-sync') {
        sfx.prime()
        sound.current = true
        if (next !== null) sfx.play(cues[next])
      }
      setStep(next)
    }
    const words = useCopy(labels[id], locale)
    const title = tr(catalogEntry('x-lab-' + id)!.title, locale)
    return (
      <SceneHost bg="#08131e" film={false} label={title} className={styles.lab}>
        <header>
          <span>
            {tr(simulation, locale)} · {copy.tech}
          </span>
          <h2>{title}</h2>
        </header>
        <div className={styles.plot}>
          <Plot key={step ?? 'auto'} id={id} words={words} steps={copy.steps} selected={step} running={running} sound={sound} />
        </div>
        <p>{copy.caption}</p>
        <div className={styles.controls}>
          {copy.steps.map((label, i) => (
            <button key={label} type="button" aria-pressed={step === i} onClick={() => select(i)}>
              {label}
            </button>
          ))}
          <button type="button" aria-pressed={step === null} onClick={() => select(null)}>
            {tr(autoplay, locale)}
          </button>
        </div>
      </SceneHost>
    )
  }
}

const cues = ['beep', 'cut', 'chime'] as const
function Plot({
  id,
  words,
  steps,
  selected,
  running,
  sound,
}: {
  id: LabId
  words: string[]
  steps: string[]
  selected: number | null
  running: boolean
  sound: React.RefObject<boolean>
}) {
  const last = useRef(-1)
  const ref = useSceneCanvas(
    (ctx, frame) => {
      const step = draw(ctx, frame, id, words, steps, selected)
      if (step === undefined || selected !== null || !running || step === last.current) return
      last.current = step
      if (sound.current) sfx.play(cues[step])
    },
    { running: running && selected === null },
  )
  return <canvas ref={ref} role="img" aria-label={steps.join(' → ')} />
}
