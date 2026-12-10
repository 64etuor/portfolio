'use client'

import type { RefObject, RefCallback } from 'react'
import { SceneHost } from '../_host/SceneHost'
import { INVENTORY_TONES, LEDGER, LEVERS, STEPS } from './data'
import type { RackCopy } from './types'
import s from './scene.module.css'

function moduleEars() {
  return (
    <>
      <span className={`${s.ear} ${s.tl}`} />
      <span className={`${s.ear} ${s.tr}`} />
      <span className={`${s.ear} ${s.bl}`} />
      <span className={`${s.ear} ${s.br}`} />
    </>
  )
}

export interface SceneViewRefs {
  canvasRef: RefCallback<HTMLCanvasElement | null>
  rowRefs: RefObject<Array<HTMLButtonElement | null>>
  qRef: RefObject<HTMLDivElement | null>
  aRef: RefObject<HTMLDivElement | null>
  levRef: RefObject<HTMLSpanElement | null>
  idxRef: RefObject<HTMLSpanElement | null>
  ledTotalRef: RefObject<HTMLDivElement | null>
  dmmWinRef: RefObject<HTMLDivElement | null>
  surgeDotRef: RefObject<HTMLSpanElement | null>
  finalStepRef: RefObject<HTMLDivElement | null>
  digitRefs: RefObject<Array<HTMLSpanElement | null>>
  wfSvgRef: RefObject<SVGSVGElement | null>
  scopeSvgRef: RefObject<SVGSVGElement | null>
  gaugeSvgRef: RefObject<SVGSVGElement | null>
}

interface SceneViewProps {
  refs: SceneViewRefs
  t: RackCopy
  onSelectLedger: (i: number) => void
}

export function SceneView({ refs, t, onSelectLedger }: SceneViewProps) {
  const {
    canvasRef,
    rowRefs,
    qRef,
    aRef,
    levRef,
    idxRef,
    ledTotalRef,
    dmmWinRef,
    surgeDotRef,
    finalStepRef,
    digitRefs,
    wfSvgRef,
    scopeSvgRef,
    gaugeSvgRef,
  } = refs

  return (
    <SceneHost className={s.root} bg="#070809">
      <canvas ref={canvasRef} className={s.c} />
      <div className={s.scroll}>
        <div className={s.wrap}>
          <div className={s.rack}>
            <div className={`${s.railholes} ${s.l}`} aria-hidden="true" />
            <div className={`${s.railholes} ${s.r}`} aria-hidden="true" />
            <div className={s.scanbeam} aria-hidden="true" />
            <div className={s.crtflick} aria-hidden="true" />
            <div className={s.rackinner}>
              <section className={s.u} aria-label={t.aria.header}>
                {moduleEars()}
                <div className={s.head}>
                  <div className={s.logo} aria-hidden="true">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#39ff8a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 20V4" />
                      <path d="M4 20h16" />
                      <path d="M7 14l3-4 3 3 4-7" />
                    </svg>
                  </div>
                  <div className={s.brand}>
                    <h1>{t.title}</h1>
                  </div>
                  <div className={s.topmeta}>
                    <span className={s.pill}>
                      <span className={`${s.dot} ${s.run}`} ref={surgeDotRef} /> OPEX&nbsp;−85%
                    </span>
                    <span className={s.pill}>
                      <span className={s.dot} /> {t.pills.defects}
                    </span>
                    <span className={`${s.pill} ${s.mono}`}>
                      <span className={`${s.dot} ${s.warn}`} /> IATF&nbsp;16949
                    </span>
                  </div>
                </div>
              </section>

              <section className={s.u} aria-label={t.aria.board}>
                {moduleEars()}
                <div className={s.modtitle}>
                  <span className={s.uno}>LEDGER · WATERFALL</span>
                  <h3>{t.ledgerTitle}</h3>
                </div>

                <div className={s.board2}>
                  <div>
                    <div className={s.ledger} role="group" aria-label={t.aria.ledger}>
                      <div className={s.ledhead}>
                        <span>{t.cols.line}</span>
                        <span className={s.r}>{t.cols.base}</span>
                        <span className={s.r}>{t.cols.after}</span>
                      </div>
                      <div>
                        {LEDGER.map((item, i) => (
                          <button
                            className={s.ledrow}
                            type="button"
                            key={i}
                            ref={(node) => {
                              rowRefs.current[i] = node
                            }}
                            style={{ animationDelay: `${(1.05 + i * 0.11).toFixed(2)}s` }}
                            onClick={() => onSelectLedger(i)}
                            onFocus={() => onSelectLedger(i)}
                          >
                            <span className={s.li}>
                              <span className={s.led} />
                              <span className={s.min0}>
                                <span className={s.nm}>{t.ledger[i]?.nm}</span>
                              </span>
                            </span>
                            <span className={s.base}>{item.base}</span>
                            <span className={`${s.cut} ${item.cut === 0 ? s.zero : ''}`}>{item.cut === 0 ? '0' : item.cut}</span>
                          </button>
                        ))}
                      </div>
                      <div className={s.ledtot} ref={ledTotalRef}>
                        <span className={s.nm}>{t.total}</span>
                        <span className={s.base}>100</span>
                        <span className={s.cut}>15</span>
                      </div>
                    </div>

                    <div className={s.interro} aria-live="polite">
                      <div className={s.qh}>
                        <span className={s.qt}>{t.note}</span>
                        <span className={s.qn} ref={idxRef}>{`${t.item} 01 / ${String(LEDGER.length).padStart(2, '0')}`}</span>
                      </div>
                      <div className={s.qq} ref={qRef} />
                      <div className={s.qa} ref={aRef} />
                      <span className={s.qlev} ref={levRef} />
                    </div>
                  </div>

                  <div className={s.wfwrap}>
                    <div className={s.wfchart}>
                      <div className={s.ovl} />
                      <span className={`${s.wfcorner} ${s.tl} ${s.mono}`}>OPEX INDEX</span>
                      <span className={`${s.wfcorner} ${s.tr} ${s.mono}`}>ILLUSTRATIVE</span>
                      <span className={`${s.wfcorner} ${s.br} ${s.mono}`}>ENDPOINT −85%</span>
                      <svg
                        className={s.wfsvg}
                        ref={wfSvgRef}
                        viewBox="0 0 520 300"
                        preserveAspectRatio="xMidYMid meet"
                        role="img"
                        aria-label={t.aria.waterfall}
                      />
                    </div>

                    <div className={s.wfsteps}>
                      {STEPS.map((step, i) => (
                        <div
                          className={`${s.wfstep} ${step.kind !== 'step' ? s[step.kind] : ''}`}
                          key={i}
                          ref={step.kind === 'final' ? finalStepRef : undefined}
                          style={{ animationDelay: `${(0.95 + i * 0.14).toFixed(2)}s` }}
                        >
                          <span className={s.si}>{step.si}</span>
                          <span>
                            <div className={s.sn}>{t.steps[i]?.nm}</div>
                            <div className={s.sd}>{t.steps[i]?.sd}</div>
                          </span>
                          <span className={s.sv}>
                            {step.kind === 'step' ? `−${step.drop} → ${step.val}` : step.val}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className={s.illnote}>{t.footnote}</div>
                  </div>
                </div>
              </section>

              <section className={s.u} aria-label={t.aria.levers}>
                {moduleEars()}
                <div className={s.modtitle}>
                  <span className={s.uno}>LEVERS</span>
                  <h3>{t.leversTitle}</h3>
                </div>
                <div className={s.levgrid}>
                  {LEVERS.map((key, i) => (
                    <div className={s.lev} key={key}>
                      <div className={s.lk}>{key}</div>
                      <div className={s.lt}>{t.levers[i]?.title}</div>
                      <div className={s.ld}>{t.levers[i]?.desc}</div>
                    </div>
                  ))}
                </div>
              </section>

              <section className={s.u} aria-label={t.aria.instruments}>
                {moduleEars()}
                <div className={s.modtitle}>
                  <span className={s.uno}>INSTRUMENTS</span>
                  <h3>{t.instrumentsTitle}</h3>
                </div>
                <div className={s.instgrid}>
                  <div className={s.inst}>
                    <div className={s.insth}>
                      <span className={s.il} />
                      <span className={s.it}>{t.dmm.title}</span>
                      <span className={s.iu}>PERCENT · DC</span>
                    </div>
                    <div className={s.dmm}>
                      <div className={s.dlabel}>{t.dmm.label}</div>
                      <div className={s.dwin} ref={dmmWinRef} aria-label={t.aria.dmm}>
                        <span className={s.sign}>−</span>
                        {[8, 5].map((d, i) => (
                          <span
                            className={s.digit}
                            data-d={d}
                            key={i}
                            ref={(node) => {
                              digitRefs.current[i] = node
                            }}
                          />
                        ))}
                        <span className={s.unit}>%</span>
                      </div>
                      <div className={s.drange}>
                        <span>RANGE 0–100%</span>
                        <span>HOLD · ENDPOINT</span>
                      </div>
                    </div>
                  </div>

                  <div className={s.inst}>
                    <div className={s.insth}>
                      <span className={s.il} />
                      <span className={s.it}>{t.scopeTitle}</span>
                      <span className={s.iu}>100 → 15</span>
                    </div>
                    <div className={s.scope}>
                      <div className={s.scopewrap}>
                        <svg
                          ref={scopeSvgRef}
                          viewBox="0 0 360 150"
                          preserveAspectRatio="none"
                          role="img"
                          aria-label={t.aria.scope}
                        />
                      </div>
                      <div className={s.scopefoot}>
                        <span>BASE <b>100</b> idx</span>
                        <span>SWEEP · loop</span>
                        <span>END <b>15</b> idx</span>
                      </div>
                    </div>
                  </div>

                  <div className={s.inst}>
                    <div className={s.insth}>
                      <span className={s.il} />
                      <span className={s.it}>{t.gaugeTitle}</span>
                      <span className={s.iu}>INDEX</span>
                    </div>
                    <div className={s.gauge}>
                      <svg ref={gaugeSvgRef} viewBox="0 0 200 124" role="img" aria-label={t.aria.gauge} />
                      <div className={s.gcap}>
                        BASE <b>100</b> · NOW <b>15</b> idx
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section className={s.u} aria-label={t.aria.systems}>
                {moduleEars()}
                <div className={s.modtitle}>
                  <span className={s.uno}>SYSTEMS</span>
                  <h3>{t.systemsTitle}</h3>
                </div>
                <div className={s.inv}>
                  {t.systems.map((item, i) => (
                    <div className={s.invrow} key={i}>
                      <div>
                        <div className={s.nm}>{item.nm}</div>
                        <div className={s.cap}>{item.cap}</div>
                      </div>
                      <div className={s.cap}>{item.role}</div>
                      <div className={`${s.stled} ${s[INVENTORY_TONES[i] ?? 'ok']}`}>
                        <span className={s.d} /> {item.status}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </SceneHost>
  )
}
