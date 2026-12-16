'use client'

import { useRef } from 'react'
import { SceneHost } from '../_host/SceneHost'
import { useThreeScene } from '../_host/three/useThreeScene'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { STATIONS, type LabelId, T } from './data'
import { emptyHud, setupMesLine, type Hud } from './runtime'
import s from './scene.module.css'

const POS: Partial<Record<LabelId, string>> = {
  cut: 'below',
  wool: 'below',
  seal: 'below',
  gauge: 'below',
  vision: 'below',
  stack: 'below',
  'p-legacy': 'right',
  'p-opc': 'right',
  'p-tcp': 'right',
  core: 'right',
}

// 글라스울 파우치(배터리 화재 방지) 자동화 라인 — MES 외주비 누락분을 자체 개발
// (OPC UA · TCP/IP 비전 · 구형 검사 장비 → PostgreSQL → Django/DRF → Dash · Electron 클라이언트).
export default function Scene({ running = true, onReady, locale }: SceneProps) {
  const c = useCopy(COPY, locale)
  const hudRef = useRef<Hud>(emptyHud())
  const ref = useThreeScene((ctx) => setupMesLine(ctx, hudRef), {
    running,
    holoStart: T.ledgerOut[1],
    onReady,
    background: '#04070a',
    fov: 38,
    exposure: 1.0,
    bloom: { strength: 0.8, radius: 0.55, threshold: 0.9 },
  })
  const labelRef = (id: LabelId) => (el: HTMLDivElement | null) => {
    hudRef.current.labels[id] = el
  }

  const labels: { id: LabelId; main: string; sub?: string; tone: string }[] = [
    ...STATIONS.map((st, i) => ({ id: st.id as LabelId, main: c.stations[i].label, sub: c.stations[i].sub, tone: st.proto as string })),
    { id: 'legacy', main: c.legacy, sub: c.legacySub, tone: 'legacy' },
    { id: 'p-opc', main: c.pOpc, tone: 'opc' },
    { id: 'p-tcp', main: c.pTcp, tone: 'tcp' },
    { id: 'p-legacy', main: c.pLegacy, tone: 'legacy' },
    { id: 'core', main: c.core, sub: c.coreSub, tone: 'core' },
    { id: 'api', main: c.api, sub: c.apiSub, tone: 'api' },
    { id: 'dash', main: c.dash, sub: c.dashSub, tone: 'dash' },
    { id: 'client', main: c.client, sub: c.clientSub, tone: 'client' },
  ]

  return (
    <SceneHost bg="#04070a" film={false} label={c.title}>
      <div ref={ref} className={s.canvas} />
      <div className={s.hud} data-locale={locale === 'en' ? 'en' : 'ko'} aria-hidden>
        {labels.map((l) => (
          <div key={l.id} ref={labelRef(l.id)} className={s.label} data-label={l.id} data-tone={l.tone} data-pos={POS[l.id]}>
            <div className={l.id.startsWith('p-') ? s.proto : s.tag}>
              <span className={s.tagMain}>{l.main}</span>
              {l.sub && <span className={s.tagSub}>{l.sub}</span>}
            </div>
          </div>
        ))}

        <header className={s.title}>
          <div className={s.titleMain}>{c.title}</div>
        </header>

        <section
          className={s.ledger}
          ref={(el) => {
            hudRef.current.ledger = el
          }}
        >
          <div className={s.ledgerHead}>{c.ledgerHead}</div>
          <div className={s.row}>
            <span>{c.rowEquip}</span>
            <span className={s.over}>{c.rowEquipVal}</span>
          </div>
          <div
            className={s.row}
            data-state="missing"
            ref={(el) => {
              hudRef.current.mesRow = el
            }}
          >
            <span>{c.rowMes}</span>
            <span className={s.mesVal}>
              <span className={s.missing}>{c.rowMesMissing}</span>
              <span className={s.built}>→ {c.rowMesBuilt}</span>
            </span>
          </div>
        </section>

        <div
          className={s.headline}
          ref={(el) => {
            hudRef.current.head = el
          }}
        >
          <div className={s.headMain}>{c.headline}</div>
        </div>

      </div>
    </SceneHost>
  )
}
