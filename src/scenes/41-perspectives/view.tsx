'use client'

import type React from 'react'
import type { Resolved } from '../_host/copy'
import { SceneHost } from '../_host/SceneHost'
import { DEV, FIELD } from './constants'
import type { COPY } from './copy'
import type { ProcNode, Screen } from './types'
import s from './scene.module.css'

type Copy = Resolved<typeof COPY>

function ProcPanel({
  item,
  title,
  nodesRef,
  index,
}: {
  item: Screen
  title: string
  nodesRef: React.MutableRefObject<ProcNode[]>
  index: number
}) {
  return (
    <div
      className={s.proc}
      ref={(el) => {
        nodesRef.current[index].root = el
      }}
    >
      <div className={s.cap}>
        <span className={s.dot} />
        <b>{title}</b>
        <span className={s.tg}>{item.tag}</span>
      </div>
      <div
        className={s.scr}
        ref={(el) => {
          nodesRef.current[index].scr = el
        }}
      >
        <iframe
          scrolling="no"
          title={title}
          ref={(el) => {
            nodesRef.current[index].iframe = el
          }}
        />
      </div>
    </div>
  )
}

export interface PerspectivesViewProps {
  copy: Copy
  canvasRef: React.Ref<HTMLCanvasElement>
  fieldHeroRef: React.MutableRefObject<HTMLDivElement | null>
  devHeroRef: React.MutableRefObject<HTMLDivElement | null>
  fieldDimRefs: React.MutableRefObject<Array<HTMLSpanElement | null>>
  devDimRefs: React.MutableRefObject<Array<HTMLSpanElement | null>>
  fieldProcRefs: React.MutableRefObject<ProcNode[]>
  devProcRefs: React.MutableRefObject<ProcNode[]>
  vlabelRef: React.MutableRefObject<HTMLSpanElement | null>
  puckRef: React.MutableRefObject<HTMLSpanElement | null>
}

export function PerspectivesView({
  copy,
  canvasRef,
  fieldHeroRef,
  devHeroRef,
  fieldDimRefs,
  devDimRefs,
  fieldProcRefs,
  devProcRefs,
  vlabelRef,
  puckRef
}: PerspectivesViewProps) {
  // Callback refs for the blurred ("dim") words — same slots in both languages.
  const fieldDim = (i: number) => (el: HTMLSpanElement | null) => {
    fieldDimRefs.current[i] = el
  }
  const devDim = (i: number) => (el: HTMLSpanElement | null) => {
    devDimRefs.current[i] = el
  }
  return (
    <SceneHost
      className={s.stage}
      bg="#050505"
      overlay={{
        grain: { opacity: 0.045, z: 69, dur: '1.12s' },
        scan: {
          bg: 'repeating-linear-gradient(0deg, rgba(0, 0, 0, 0) 0px, rgba(0, 0, 0, 0) 2px, rgba(0, 0, 0, 0.2) 3px, rgba(0, 0, 0, 0) 4px)',
          z: 70,
          opacity: 0.5,
        },
        vignette: {
          bg: 'radial-gradient(ellipse 140% 124% at 50% 50%, rgba(0, 0, 0, 0) 56%, rgba(0, 0, 0, 0.62) 100%)',
          z: 71,
        },
      }}
    >
      <canvas ref={canvasRef} className={s.c} />

      <div className={s.kicker}>
        <span className={s.rec} />
        <span className={s.vlabel} ref={vlabelRef}>
          {copy.view.field}
        </span>
      </div>

      <div className={`${s.hero} ${s.fieldHero}`} ref={fieldHeroRef}>
        <h1 className={`${s.l1} ${s.kr}`}>
          {copy.field.l1.pre}<em>{copy.field.l1.em}</em>{copy.field.l1.post}
        </h1>
        <h2 className={`${s.l2} ${s.kr}`}>
          {copy.field.l2.a}
          <span className={s.dim} ref={fieldDim(0)}>{copy.field.l2.dim0}</span>
          {copy.field.l2.b}
          <span className={s.dim} ref={fieldDim(1)}>{copy.field.l2.dim1}</span>
          {copy.field.l2.c}
          <span className={s.strange}>{copy.field.l2.strange}</span>
          {copy.field.l2.d}
        </h2>
      </div>

      <div className={`${s.hero} ${s.devHero}`} ref={devHeroRef}>
        <h1 className={`${s.l1} ${s.kr}`}>
          {copy.dev.l1.pre}<em>{copy.dev.l1.em}</em>{copy.dev.l1.post}
        </h1>
        <h2 className={`${s.l2} ${s.kr}`}>
          {copy.dev.l2.a}
          <span className={s.dim} ref={devDim(0)}>{copy.dev.l2.dim0}</span>
          {copy.dev.l2.b}
          <span className={s.dim} ref={devDim(1)}>{copy.dev.l2.dim1}</span>
          {copy.dev.l2.c}
          <span className={s.strange}>{copy.dev.l2.strange}</span>
          {copy.dev.l2.d}
        </h2>
      </div>

      <div className={`${s.procs} ${s.fieldProcs}`}>
        {FIELD.map((item, index) => (
          <ProcPanel item={item} title={copy.panels.field[index]} nodesRef={fieldProcRefs} index={index} key={item.file} />
        ))}
      </div>
      <div className={`${s.procs} ${s.devProcs}`}>
        {DEV.map((item, index) => (
          <ProcPanel item={item} title={copy.panels.dev[index]} nodesRef={devProcRefs} index={index} key={item.file} />
        ))}
      </div>

      <div className={s.rail}>
        <div className={s.ends}>
          <span className={s.lf}>{copy.rail.field}</span>
          <span className={s.rt}>{copy.rail.system}</span>
        </div>
        <div className={s.track}>
          <span className={s.tick} style={{ left: '0%' }} />
          <span className={s.tick} style={{ left: '50%' }} />
          <span className={s.tick} style={{ left: '100%' }} />
          <span className={s.puck} ref={puckRef} />
        </div>
      </div>

    </SceneHost>
  )
}
