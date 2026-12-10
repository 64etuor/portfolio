import type { RefCallback, RefObject } from 'react'
import { SceneHost } from '../_host/SceneHost'
import { rootBg } from './constants'
import type { ElementKey, GovCopy } from './types'
import s from './scene.module.css'

// 정지 조건별 위험 막대(COPY.guards 와 같은 순서)
const GUARD_METER = ['22%', '14%', '9%']

/** dom.ts 의 ledClass 와 같은 클래스 — 렌더 중에는 런타임 ctx 를 만지지 않는다 */
const led = (kind: 'ok' | 'amber' | 'rust' | 'dim') => `${s.led} ${s[kind]}`

type ViewProps = {
  rootRef: RefObject<HTMLDivElement | null>
  /** 엘리먼트를 런타임의 elRefs 에 등록하는 ref 콜백 */
  el: (key: ElementKey) => RefCallback<HTMLElement>
  t: GovCopy
  pipeRef: RefCallback<HTMLCanvasElement>
  hbRef: RefCallback<HTMLCanvasElement>
  graphRef: RefCallback<HTMLCanvasElement>
  lintRef: RefCallback<HTMLCanvasElement>
  onJobAccept: () => void
  onJobReject: () => void
  onApproveACP: () => void
  onDenyACP: () => void
  onKillTicker: () => void
}

/** agent-governance 씬의 대용량 정적 JSX. ref 콜백/핸들러만 주입받는 순수 뷰. */
export function View({
  rootRef,
  el,
  t,
  pipeRef,
  hbRef,
  graphRef,
  lintRef,
  onJobAccept,
  onJobReject,
  onApproveACP,
  onDenyACP,
  onKillTicker,
}: ViewProps) {
  return (
    <SceneHost className={s.root} bg="#06080c" style={{ background: rootBg }} scroll>
      <div className={s.wrap} ref={rootRef}>
        <div className={s.topbar}>
          <div className={s.brand}>
            <div className={s.logo} />
            <h1>Boule Control Room</h1>
          </div>
          <div className={s.spacer} />
          <div className={s['stat-strip']}>
            <div className={s.chip}>
              <span className={s.dot} />SESSION <b ref={el('sStat')}>LIVE</b>
            </div>
            <div className={s.chip}>SSOT <b>AGENTS.md</b></div>
            <div className={s.chip}>LINT <b ref={el('lintChip')}>48/48</b></div>
            <div className={s.chip}>JOBS <b ref={el('jobOk')}>0</b>✓ / <b className={s.jobFail} ref={el('jobFail')}>0</b>✗</div>
            <div className={`${s.chip} ${s.warn}`}>
              <span className={s.dot} />LATCH <b ref={el('latchCt')}>0</b>
            </div>
            <div className={s.chip}>CAPTURE <b ref={el('capCt')}>0</b>/d</div>
          </div>
          <div className={s.clock} ref={el('clock')}>--:--:--</div>
        </div>

        <div className={s.grid}>
          <section className={`${s.panel} ${s.fleet}`}>
            <div className={s.corner} />
            <div className={s.ph}>
              <span className={s.tag}>FLEET</span>
              <h2>Agent Fleet</h2>
              <span className={s.pin} ref={el('fleetActive')}>5 types</span>
            </div>
            <div ref={el('agentList')} />

            <div className={s.registry}>
              <div className={s['reg-head']}>ServiceRegistry · lifecycle</div>
              <div ref={el('regList')} />
            </div>

            <div className={s.job}>
              <div className={s.jh}>
                ⌬ Codex Job <span className={s.jobId} ref={el('jobId')}>job#0481</span>
                <span className={s.badge} ref={el('jobBadge')}>RUNNING</span>
              </div>
              <div className={s.prog}><i ref={el('jobProg')} /></div>
              <div className={s.row}><span>timeout</span><b>900s</b></div>
              <div className={s.row}><span>maxTurns</span><b>24</b></div>
              <div className={s.row}><span>costCap</span><b ref={el('jobCost')}>$2.40 / $5.00</b></div>
              <div className={`${s.row} ${s.rowLast}`}><span>turns used</span><b ref={el('jobTurns')}>7 / 24</b></div>
              <div className={s.acts}>
                <div className={`${s.mini} ${s.accept}`} onClick={onJobAccept}>ACCEPT proposal</div>
                <div className={`${s.mini} ${s.reject}`} onClick={onJobReject}>REJECT · kill</div>
              </div>
            </div>
          </section>

          <section className={`${s.panel} ${s.pipe}`}>
            <div className={s.corner} />
            <div className={s.ph}>
              <span className={s.tag}>CORE</span>
              <h2>Boule Pipeline</h2>
              <span className={s.pin} ref={el('evHead')}>e0000</span>
            </div>

            <div className={s['pipe-canvas-wrap']}>
              <canvas ref={pipeRef} className={s.pipeCanvas} />
            </div>

            <div className={s['lamp-row']}>
              <div className={s.lamp}>
                <div className={s.lab}>readiness gate</div>
                <div className={s.val}><span className={led('ok')} ref={el('gateLed')} /><span ref={el('gateTxt')}>RELEASE</span></div>
              </div>
              <div className={s.lamp}>
                <div className={s.lab}>ticker · heartbeat</div>
                <div className={s.val}><span className={led('ok')} ref={el('tickLed')} /><span ref={el('tickTxt')}>RUNNING</span></div>
              </div>
              <div className={s.lamp}>
                <div className={s.lab}>autonomy · bounded envelope</div>
                <div className={s.val}><span className={led('ok')} ref={el('autLed')} /><span ref={el('autTxt')} style={{ color: 'var(--signal)' }}>FAIL-CLOSED</span></div>
              </div>
              <div className={s.lamp}>
                <div className={s.lab}>attention latch</div>
                <div className={s.val}><span className={led('dim')} ref={el('latchLed')} /><span ref={el('latchTxt')}>armed</span></div>
              </div>
            </div>

            <div className={s['hb-wrap']}>
              <canvas className={s['hb-canvas']} ref={hbRef} />
              <div className={s['hb-bpm']} ref={el('bpm')}>72 bpm</div>
            </div>

            <div className={s['pipe-controls']}>
              <div className={s.btn} ref={el('killTicker')} onClick={onKillTicker}><span className={s.led} />KILL TICKER</div>
              <span className={s['ticker-mini']} ref={el('killNote')}>{t.pipe.killHint}</span>
            </div>
          </section>

          <section className={`${s.panel} ${s.know}`}>
            <div className={s.corner} />
            <div className={s.ph}>
              <span className={s.tag}>KNOWLEDGE</span>
              <h2>LLM Wiki · Lineage Graph</h2>
              <span className={s.pin}>3-layer</span>
            </div>

            <div className={s['wiki-stack']}>
              <div className={s.layer}><span className={s.ln}>raw</span><span className={s.desc}>{t.layers.raw}</span><span className={s.ct} ref={el('rawCt')}>1,284</span><span className={s.flow} data-d="0" /></div>
              <div className={s.layer}><span className={s.ln}>wiki</span><span className={s.desc}>ingest · query · lint</span><span className={s.ct} ref={el('wikiCt')}>412</span><span className={s.flow} data-d="1" /></div>
              <div className={s.layer}><span className={s.ln}>schema</span><span className={s.desc}>{t.layers.schema}</span><span className={s.ct} ref={el('schCt')}>96</span><span className={s.flow} data-d="2" /></div>
            </div>

            <div className={s['know-sub']}>GraphRAG · Leiden community · multi-hop</div>
            <div className={s['graph-canvas-wrap']}>
              <canvas ref={graphRef} className={s.graphCanvas} />
            </div>
            <div className={s['graph-trace']} ref={el('gtrace')}>{t.traceIdle}</div>
          </section>

          <section className={`${s.panel} ${s.human}`}>
            <div className={s.corner} />
            <div className={s.ph}>
              <span className={s.tag}>HUMAN-IN-THE-LOOP</span>
              <h2>Hermes ACP · human approval gate</h2>
            </div>

            <div className={`${s.acp} ${s.pending}`} ref={el('acp')}>
              <div className={s.ah}>
                <div className={s.ic}>!</div>
                <div className={s.t}>{t.acp.title}</div>
                <div className={s.state} ref={el('acpState')}>AWAITING</div>
              </div>
              <div className={s.q} ref={el('acpQ')}>
                {t.acp.request} <span className={s.k}>git push origin main</span><br />
                {t.acp.scope}
              </div>
              <div className={s.acts}>
                <div className={`${s.mini} ${s.accept}`} onClick={onApproveACP}>APPROVE</div>
                <div className={`${s.mini} ${s.reject}`} onClick={onDenyACP}>DENY</div>
              </div>
            </div>

            <div className={s.envelope}>
              <div className={`${s['reg-head']} ${s.regHeadEnvelope}`}>{t.envelope.head}</div>
              <div className={s['env-row']}><span className={led('ok')} />{t.envelope.read}<span className={s.tail}>{t.envelope.auto}</span></div>
              <div className={s['env-row']}><span className={led('ok')} />{t.envelope.plan}<span className={s.tail}>{t.envelope.auto}</span></div>
              <div className={s['env-row']}><span className={led('amber')} ref={el('envWrite')} />{t.envelope.write}<span className={s.tail} ref={el('envWriteTail')}>{t.envelope.gated}</span></div>
              <div className={s['env-row']}><span className={led('amber')} ref={el('envPrio')} />{t.envelope.prio}<span className={s.tail} ref={el('envPrioTail')}>{t.envelope.gated}</span></div>
            </div>
          </section>

          <section className={`${s.panel} ${s.log}`}>
            <div className={s.corner} />
            <div className={s.ph}>
              <span className={s.tag}>OBSERVABILITY</span>
              <h2>Append-only Event Store</h2>
              <span className={s.pin}>SQLite · 50+ migrations</span>
            </div>
            <div className={s.logbody}>
              <div className={s.stream}>
                <div className={s.sh}>EVENT LOG <span className={s.ct} ref={el('evTotal')}>e0000</span></div>
                <div className={s.feed} ref={el('evFeed')} />
              </div>
              <div className={s.stream}>
                <div className={s.sh}>TOOL / MCP STREAM <span className={s.ct} ref={el('toolTotal')}>0</span></div>
                <div className={s.feed} ref={el('toolFeed')} />
              </div>
            </div>
          </section>

          <section className={`${s.panel} ${s.guards}`}>
            <div className={s.corner} />
            <div className={s.ph}>
              <span className={s.tag}>GOVERNANCE</span>
              <h2>Failure modes · stop conditions</h2>
              <span className={s.pin}>contained</span>
            </div>
            {t.guards.map((guard, i) => (
              <div className={s.guard} key={i}>
                <div className={s.gh}><span className={s.led} />{guard.name}<span className={s.st}>CONTAINED</span></div>
                <div className={s.gd}>{guard.stop}</div>
                <div className={s.meter}><i style={{ width: GUARD_METER[i] }} /></div>
              </div>
            ))}
          </section>

          <section className={`${s.panel} ${s.vault}`}>
            <div className={s.corner} />
            <div className={s.ph}>
              <span className={s.tag}>VAULT</span>
              <h2>Vault Governance</h2>
            </div>

            <div className={s['vault-grid']}>
              <div className={s.vcard}>
                <div className={s.vch}><span className={s.vt}>CONSTITUTION · SSOT</span><span className={s.vp}>AUTHORITATIVE</span></div>
                <div className={s['const-row']}><span className={s.led} />AGENTS.md<span className={s.h}>30KB · English-only</span></div>
                <div className={s['const-row']}><span className={s.led} />CLAUDE.md<span className={s.h}>1-line · @AGENTS.md import</span></div>
                <div className={s['const-note']}>{t.vault.constNote}</div>
              </div>

              <div className={s.vcard}>
                <div className={s.vch}><span className={s.vt}>COMPILER · vault-lint.py</span><span className={s.vp} ref={el('lintPin')}>GATE PASS</span></div>
                <div className={s['gauge-wrap']}>
                  <div className={s.gauge}><canvas ref={lintRef} className={s.lintCanvas} /><div className={s.gnum} ref={el('lintNum')}>48/48</div></div>
                  <div className={s['gauge-meta']}>
                    <div className={s.gl}>frontmatter 7-field<b className={s.okText}>ok</b></div>
                    <div className={s.gl}>wikilink · tag taxonomy<b className={s.okText}>ok</b></div>
                    <div className={s.gl}>AUTOGEN drift <span className={s.h}>#34</span><b className={s.okText}>ok</b></div>
                    <div className={s.gl}>{t.vault.everyTurn} <b className={s.okText}>done</b></div>
                  </div>
                </div>
              </div>

              <div className={s.vcard}>
                <div className={s.vch}><span className={s.vt}>NET-ZERO LEDGER · CHANGELOG</span><span className={s.vp} ref={el('nzPin')}>BALANCED</span></div>
                <div className={s.nzList} ref={el('nzList')} />
                <div className={s['nz-bal']} ref={el('nzBal')}>slug: changelog-net-zero · [A]==[R]</div>
              </div>

              <div className={s.vcard}>
                <div className={s.vch}><span className={s.vt}>MAINTENANCE CRON</span><span className={s.vp} ref={el('cronPin')}>FRESH</span></div>
                <div className={s['cron-stack']}>
                  <div className={s['cron-row']}><span className={s.cn}>read_log</span><span className={s.bar}><i style={{ width: '88%' }} /></span><span className={s.age}>1d</span></div>
                  <div className={s['cron-row']}><span className={s.cn}>graph_health</span><span className={s.bar}><i style={{ width: '62%' }} /></span><span className={s.age}>3d</span></div>
                  <div className={s['cron-row']}><span className={s.cn}>dead_notes</span><span className={s.bar}><i className={s.due} style={{ width: '24%' }} /></span><span className={s.age}>due</span></div>
                  <div className={s['cron-row']}><span className={s.cn}>status_aging</span><span className={s.bar}><i style={{ width: '71%' }} /></span><span className={s.age}>2d</span></div>
                </div>
                <div className={s['cron-foot']}>{t.vault.cronFoot}</div>
              </div>

              <div className={`${s.vcard} ${s.wide2}`}>
                <div className={s.vch}><span className={s.vt}>TELEMETRY · read-side 5-signal</span><span className={s.vp}>MEASURED</span></div>
                <div className={s['sig-row']}>
                  <div className={s.sig} data-sig="0"><span className={s.sled} /><span className={s.sn}>read_log</span><span className={s.sv} ref={el('sig0')}>1.2k</span></div>
                  <div className={s.sig} data-sig="1"><span className={s.sled} /><span className={s.sn}>dead_notes</span><span className={s.sv} ref={el('sig1')}>7</span></div>
                  <div className={s.sig} data-sig="2"><span className={s.sled} /><span className={s.sn}>status_aging</span><span className={s.sv} ref={el('sig2')}>3</span></div>
                  <div className={s.sig} data-sig="3"><span className={s.sled} /><span className={s.sn}>graph_health</span><span className={s.sv} ref={el('sig3')}>94</span></div>
                  <div className={s.sig} data-sig="4"><span className={s.sled} /><span className={s.sn}>knowledge_gap</span><span className={s.sv} ref={el('sig4')}>12</span></div>
                </div>
                <div className={s['sig-note']}>{t.vault.sigNote}</div>
              </div>

              <div className={`${s.vcard} ${s.wide2}`}>
                <div className={s.vch}><span className={s.vt}>INSTRUCTION REVIEW PROTOCOL · audit append-only</span><span className={`${s.vp} ${s.amber}`} ref={el('auditPin')}>HUMAN-REVIEW</span></div>
                <div className={s['audit-feed']} ref={el('auditFeed')} />
                <div className={s['sig-note']}>{t.vault.auditNote}</div>
              </div>
            </div>
          </section>
        </div>

        <div className={s.footer}>
          <div className={s.impact}>
            <div className={s.imp}><b>FAIL-CLOSED</b><span>{t.footer.autonomy}</span></div>
            <div className={s.imp}><b>48/48</b><span>{t.footer.lint}</span></div>
            <div className={s.imp}><b>1-SSOT</b><span>AGENTS.md SSOT</span></div>
            <div className={s.imp}><b>append-only</b><span>{t.footer.log}</span></div>
          </div>
        </div>
      </div>
    </SceneHost>
  )
}
