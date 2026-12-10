'use client'

import type React from 'react'
import { SceneHost } from '../_host/SceneHost'
import { cx } from '../_host/dom-util'
import { CONFIG_RANGES, TOTAL_LAYERS } from './data'
import { cssVarStyle } from './draw'
import s from './scene.module.css'
import type { GcodeCopy } from './types'

function metricToneClass(cls: string) {
  if (cls === 'up') return s.up
  if (cls === 'zero') return s.zero
  return s.good
}

export interface GcodePrinterViewProps {
  canvasRef: React.Ref<HTMLCanvasElement>
  t: GcodeCopy
  tNozRef: React.MutableRefObject<HTMLElement | null>
  tBedRef: React.MutableRefObject<HTMLElement | null>
  statetagRef: React.MutableRefObject<HTMLDivElement | null>
  statetxtRef: React.MutableRefObject<HTMLSpanElement | null>
  layerRef: React.MutableRefObject<HTMLSpanElement | null>
  zRef: React.MutableRefObject<HTMLSpanElement | null>
  xRef: React.MutableRefObject<HTMLElement | null>
  yRef: React.MutableRefObject<HTMLElement | null>
  eRef: React.MutableRefObject<HTMLElement | null>
  tempRef: React.MutableRefObject<HTMLElement | null>
  etaRef: React.MutableRefObject<HTMLElement | null>
  pctRef: React.MutableRefObject<HTMLSpanElement | null>
  fillRef: React.MutableRefObject<HTMLDivElement | null>
  gcodeRef: React.MutableRefObject<HTMLDivElement | null>
  gLnRef: React.MutableRefObject<HTMLSpanElement | null>
  matMetaRef: React.MutableRefObject<HTMLDivElement | null>
  completeRef: React.MutableRefObject<HTMLElement | null>
  defectRef: React.MutableRefObject<HTMLDivElement | null>
  defectLabelRef: React.MutableRefObject<HTMLSpanElement | null>
  defectTagRef: React.MutableRefObject<HTMLSpanElement | null>
  defectTextRef: React.MutableRefObject<HTMLDivElement | null>
  reprintBtnRef: React.MutableRefObject<HTMLButtonElement | null>
  tempTargetRef: React.MutableRefObject<SVGLineElement | null>
  tempPathRef: React.MutableRefObject<SVGPathElement | null>
  tempAreaRef: React.MutableRefObject<SVGPathElement | null>
  defectSvgRef: React.MutableRefObject<SVGSVGElement | null>
  careerRefs: React.MutableRefObject<Array<HTMLDivElement | null>>
  metricRefs: React.MutableRefObject<Array<HTMLDivElement | null>>
  metricBarRefs: React.MutableRefObject<Array<HTMLElement | null>>
  skillRefs: React.MutableRefObject<Array<HTMLDivElement | null>>
  startReprint: () => void
  resetSimulation: () => void
}

export function GcodePrinterView({
  canvasRef,
  t,
  tNozRef,
  tBedRef,
  statetagRef,
  statetxtRef,
  layerRef,
  zRef,
  xRef,
  yRef,
  eRef,
  tempRef,
  etaRef,
  pctRef,
  fillRef,
  gcodeRef,
  gLnRef,
  matMetaRef,
  completeRef,
  defectRef,
  defectLabelRef,
  defectTagRef,
  defectTextRef,
  reprintBtnRef,
  tempTargetRef,
  tempPathRef,
  tempAreaRef,
  defectSvgRef,
  careerRefs,
  metricRefs,
  metricBarRefs,
  skillRefs,
  startReprint,
  resetSimulation
}: GcodePrinterViewProps) {
  return (
    <SceneHost className={s.root} bg="#0a0b0d">
      <div className={s.shell}>
        <header className={s.topbar}>
          <div className={s.brand}>
            <div className={s.logo} aria-hidden="true" />
            <div className={s.metaBlock}>
              <b>{t.brand}</b>
            </div>
          </div>
          <div className={s.mid}>
            <div className={cx(s.chip, s.hot)}>
              <span className={s.dot} />{t.chips.nozzle} <b ref={tNozRef}>215°C</b>
            </div>
            <div className={cx(s.chip, s.bedc)}>
              <span className={s.dot} />{t.chips.bed} <b ref={tBedRef}>60°C</b>
            </div>
            <div className={s.chip}>
              {t.chips.layerH} <b>0.2mm</b>
            </div>
            <div className={s.chip}>
              {t.chips.infill} <b>35%</b>
            </div>
            <div className={s.chip}>
              {t.chips.speed} <b>60mm/s</b>
            </div>
          </div>
          <div className={s.statetag} ref={statetagRef}>
            <span className={s.stateDot} />
            <span ref={statetxtRef}>PRINTING — cartridge_press_jig.gcode</span>
          </div>
        </header>

        <section className={s.stage}>
          <div className={s.panel}>
            <div className={s.head}>
              <div className={s.title}>
                <span className={s.key} />{t.chamber}
              </div>
              <div className={s.headMeta}>
                part: <b className={s.filamentText}>cartridge_press_insert_jig.stl</b> · 0.2mm · PETG-CF
              </div>
            </div>
            <div className={s.viewport}>
              <canvas ref={canvasRef} className={s.print} />
              <div className={s.vpOverlay}>
                <div className={s.vpBadge}>{t.sliced.replace('{n}', String(TOTAL_LAYERS))}</div>
                <div className={s.vpLayer}>
                  <div className={s.big}>
                    <span ref={layerRef}>0</span> / <span>{TOTAL_LAYERS}</span>
                  </div>
                  <div className={s.sub}>
                    LAYER · Z=<span ref={zRef}>0.00</span>mm
                  </div>
                </div>
                <div className={s.vpCoord}>
                  <span>
                    X<b ref={xRef}>0.0</b>
                  </span>
                  <span>
                    Y<b ref={yRef}>0.0</b>
                  </span>
                  <span className={s.e}>
                    E<b ref={eRef}>0.00</b>
                  </span>
                </div>
                <div className={s.tempgraph}>
                  <div className={s.lbl}>
                    <span>NOZZLE TEMP</span>
                    <b ref={tempRef}>215°C</b>
                  </div>
                  <svg className={s.tempCv} viewBox="0 0 178 34" preserveAspectRatio="none" aria-hidden="true">
                    <defs>
                      <linearGradient id="gcodePrinterTempFill" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0" stopColor="rgba(255,122,24,.25)" />
                        <stop offset="1" stopColor="rgba(255,122,24,0)" />
                      </linearGradient>
                    </defs>
                    <line ref={tempTargetRef} x1="0" x2="178" y1="0" y2="0" stroke="rgba(255,77,77,.3)" strokeWidth="1" strokeDasharray="3 3" />
                    <path ref={tempAreaRef} fill="url(#gcodePrinterTempFill)" />
                    <path ref={tempPathRef} fill="none" stroke="#ff7a18" strokeWidth="1.6" />
                  </svg>
                </div>
              </div>
            </div>
            <div className={s.progress}>
              <div className={s.row}>
                <span>
                  PRINT PROGRESS · <b ref={etaRef}>{t.eta.calc}</b>
                </span>
                <span className={s.pct} ref={pctRef}>
                  0%
                </span>
              </div>
              <div className={s.bar}>
                <div className={s.fill} ref={fillRef} />
              </div>
            </div>
          </div>

          <div className={cx(s.panel, s.console)}>
            <div className={s.head}>
              <div className={s.title}>
                <span className={s.key} />G-CODE STREAM
              </div>
              <div className={s.headMeta}>
                line <span className={s.ln} ref={gLnRef}>0</span> · M104/M140 · G1 X Y E
              </div>
            </div>
            <div className={s.gwrap}>
              <div className={s.gcode} ref={gcodeRef} />
            </div>
            <div className={s.spools}>
              {t.spools.map(({ name, color }) => (
                <div className={s.spool} key={name}>
                  <span className={s.spoolSwatch} style={cssVarStyle('--spool-color', color)} />
                  {name}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={s.layersgrid}>
          <div className={cx(s.panel, s.career)}>
            <div className={s.head}>
              <div className={s.title}>
                <span className={s.key} />{t.slicer}
              </div>
              <div className={s.headMeta}>PETG-CF · 0.4mm</div>
            </div>
            <div>
              {t.config.map((c, i) => (
                <div
                  className={s.layerItem}
                  data-ci={i}
                  key={CONFIG_RANGES[i]}
                  ref={(el) => {
                    careerRefs.current[i] = el
                  }}
                >
                  <div className={s.liTop}>
                    <span className={s.liOrg}>{c.name}</span>
                    <span className={s.liDate}>{CONFIG_RANGES[i]}</span>
                  </div>
                  <div className={s.liBody}>{c.body}</div>
                </div>
              ))}
            </div>
          </div>

          <div className={cx(s.panel, s.metrics)}>
            <div className={s.head}>
              <div className={s.title}>
                <span className={cx(s.key, s.solidKey)} />{t.qc}
              </div>
            </div>
            <div className={s.metricList}>
              {t.metrics.map((m, i) => (
                <div
                  className={s.metric}
                  data-mi={i}
                  key={m.label}
                  ref={(el) => {
                    metricRefs.current[i] = el
                  }}
                >
                  <div className={s.mlabel}>
                    <b>{m.label}</b>
                  </div>
                  <div className={cx(s.mbar, s.mval, metricToneClass(m.cls))}>
                    <i
                      ref={(el) => {
                        metricBarRefs.current[i] = el
                      }}
                    />
                  </div>
                  <div className={cx(s.mval, metricToneClass(m.cls))}>{m.val}</div>
                </div>
              ))}
            </div>

            <div className={s.defect} ref={defectRef}>
              <div className={s.defectHead}>
                <span className={s.defectLabel}>
                  <span className={s.dot} />
                  <span ref={defectLabelRef}>{t.note.label}</span>
                </span>
                <span className={s.defectTag} ref={defectTagRef}>
                  layer 042
                </span>
              </div>
              <div className={s.defectBody}>
                <div className={s.defectCanvasWrap}>
                  <svg ref={defectSvgRef} className={s.defectCv} viewBox="0 0 480 46" preserveAspectRatio="none" aria-hidden="true" />
                </div>
                <div className={s.dtxt} ref={defectTextRef}>
                  {t.note.text}
                </div>
                <button className={s.reprint} type="button" ref={reprintBtnRef} onClick={startReprint}>
                  {t.note.apply}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className={s.skillstrip}>
          <div className={s.head}>
            <div className={s.title}>
              <span className={s.key} />{t.spoolsTitle}
            </div>
            <div className={s.headMeta} ref={matMetaRef}>
              {t.spoolsLoaded.replace('{n}', '0').replace('{t}', String(t.spools.length))}
            </div>
          </div>
          <div className={s.skillwrap}>
            {t.spools.map(({ name, color }, i) => (
              <div
                className={s.matspool}
                data-si={i}
                key={name}
                ref={(el) => {
                  skillRefs.current[i] = el
                }}
                style={cssVarStyle('--spool-color', color)}
              >
                <span className={s.ring} />
                <span className={s.matLabel}>{name}</span>
              </div>
            ))}
          </div>
        </section>

        <section className={s.complete} ref={completeRef}>
          <div className={s.cbar}>
            <div className={s.cl}>
              <div className={s.stamp}>BUILD LOGGED</div>
              <div className={s.ci}>
                <b>{t.complete.title}</b>
                <span>{t.complete.meta}</span>
              </div>
            </div>
            <div className={s.cc}>
              <button className={cx(s.btn, s.active, s.replayBtn)} type="button" onClick={resetSimulation}>
                ⟲ REPLAY BUILD
              </button>
            </div>
          </div>
        </section>
      </div>
    </SceneHost>
  )
}
