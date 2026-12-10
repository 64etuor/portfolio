// db-architecture — static scene shell (JSX only, no logic).
// All dynamic DOM is built imperatively in runtime.ts against the data-id anchors below.
// Visuals/markup identical to the original Scene.tsx inline JSX.

import type { Resolved } from '../_host/copy'
import type { COPY } from './copy'
import s from './scene.module.css'

export function SceneShell({ t }: { t: Resolved<typeof COPY> }) {
  return (
    <div className={s.app}>
      {/* ============ HEADER ============ */}
      <header className={s.header}>
        <div className={s.brand}>
          <div className={s.logo}>db</div>
          <div>
            data<b>·</b>studio <span style={{ color: 'var(--dim)', fontWeight: 500 }}>/ schema.lab</span>
          </div>
        </div>
        <div className={s.tabs}>
          <button className={`${s.tab} ${s.active}`} data-view="erd">
            <span className={s.idx}>01</span> {t.tabs.erd}
          </button>
          <button className={s.tab} data-view="arch">
            <span className={s.idx}>02</span> {t.tabs.arch}
          </button>
          <button className={s.tab} data-view="sm">
            <span className={s.idx}>03</span> {t.tabs.sm}
          </button>
        </div>
        <div className={s.spacer} />
        <div className={s.metaPill}>
          <span className={`${s.dot} ${s.live}`} /> <span data-id="engineLbl">PostgreSQL engine</span>
        </div>
        <div className={s.metaPill}>
          connected: <span style={{ color: 'var(--acc)' }}>local.dev</span>
        </div>
      </header>

      {/* ============ MAIN ============ */}
      <main className={s.main}>
        {/* ===== VIEW 1: ERD ===== */}
        <section className={`${s.view} ${s.active}`} data-id="view-erd">
          <div className={s.erdShell}>
            {/* tree */}
            <aside className={s.tree}>
              <h4>schema model</h4>
              <div className={s.modelSwitch} data-id="modelSwitch" />
              <h4 style={{ paddingTop: 4 }}>tables</h4>
              <div className={s.treeList} data-id="treeList" />
            </aside>

            {/* canvas */}
            <div className={s.canvasWrap} data-id="canvasWrap">
              <div className={s.erdCanvas} data-id="erdCanvas">
                <svg className={s.relSvg} data-id="relSvg" />
                <div data-id="tableLayer" />
              </div>
              <div className={s.zoombar}>
                <button className={s.zb} data-id="zin">
                  +
                </button>
                <button className={s.zb} data-id="zout">
                  &#8722;
                </button>
                <button className={s.zb} data-id="zfit">
                  &#10626;
                </button>
              </div>
              <div className={s.hint}>{t.erd.hint}</div>
              <div className={s.erdStats}>
                <div className={s.erdStat}>
                  <span className={s.lbl}>{t.erd.stats.rows}</span>
                  <span className={s.val} data-id="erdRows">
                    --
                  </span>
                </div>
                <div className={s.erdStat}>
                  <span className={s.lbl}>{t.erd.stats.qps}</span>
                  <span className={`${s.val} ${s.blue}`} data-id="erdQps">
                    --
                  </span>
                </div>
                <div className={s.erdStat}>
                  <span className={s.lbl}>{t.erd.stats.tx}</span>
                  <span className={`${s.val} ${s.gold}`} data-id="erdTx">
                    --
                  </span>
                </div>
                <div className={s.erdStat}>
                  <span className={s.lbl}>{t.erd.stats.lag}</span>
                  <span className={s.val} data-id="erdLag">
                    --
                  </span>
                </div>
              </div>
            </div>

            {/* DDL */}
            <aside className={s.ddl}>
              <div className={s.ddlH}>
                <span className={s.tg}>DDL</span>
                <span className={`${s.ti} ${s.mono}`} data-id="ddlTitle">
                  &#8212;
                </span>
                <button className={s.copy} data-id="copyBtn">
                  copy
                </button>
              </div>
              <div className={s.ddlBody}>
                <pre className={s.code} data-id="ddlCode" />
              </div>
              <div className={s.relsNote}>
                <h5>relationships</h5>
                <div data-id="relList" />
              </div>
            </aside>
          </div>
        </section>

        {/* ===== VIEW 2: ARCHITECTURE ===== */}
        <section className={s.view} data-id="view-arch">
          <div className={s.arch}>
            <div className={s.archHead}>
              <h2>{t.arch.title}</h2>
              <div className={s.archCtrl}>
                <button className={s.btn} data-id="archSpeed">
                  speed: 1x
                </button>
                <button className={`${s.btn} ${s.primary}`} data-id="archToggle">
                  &#9646;&#9646; pause flow
                </button>
              </div>
            </div>

            <div className={s.archStage} data-id="archStage">
              <svg className={s.flowSvg} data-id="flowSvg" />

              <div className={s.counter}>
                <div className={`${s.big} ${s.mono}`} data-id="evtCount">
                  0
                </div>
                <div className={s.lbl}>records committed &#8594; Power BI</div>
              </div>

              <div className={s.cdcLogWrap} data-id="cdcLogWrap">
                <div className={s.cdcLogHead}>
                  <span className={`${s.dot} ${s.live}`} />
                  {t.arch.evtHead}
                  <b data-id="cdcLogTag">MES / PostgreSQL</b>
                  <span className={`${s.qps} ${s.mono}`} data-id="cdcQps">
                    {t.arch.evtRate.replace('{n}', '--')}
                  </span>
                </div>
                <div className={s.cdcLogBody} data-id="cdcLogBody" />
              </div>

              <div className={s.legend}>
                <span>
                  <i style={{ background: 'var(--acc)' }} />
                  {t.arch.legend.input}
                </span>
                <span>
                  <i style={{ background: 'var(--acc2)' }} />
                  {t.arch.legend.opcua}
                </span>
                <span>
                  <i style={{ background: 'var(--gold)' }} />
                  {t.arch.legend.store}
                </span>
                <span>
                  <i style={{ background: 'var(--viol)' }} />
                  {t.arch.legend.bi}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ===== VIEW 3: STATE MACHINE + RECURSIVE ===== */}
        <section className={s.view} data-id="view-sm">
          <div className={s.smShell}>
            {/* LEFT: state machine */}
            <div className={`${s.pane} ${s.left}`}>
              <div className={s.paneH}>
                <h3>
                  <span className={s.em}>work_order</span> {t.sm.title}
                </h3>
                <p className={s.mono}>status: OPEN | IN_PROGRESS | COMPLETED | CLOSED | HOLD | CANCELLED</p>
              </div>
              <div className={s.paneBody}>
                <svg className={s.smSvg} data-id="smSvg" viewBox="0 0 560 420" preserveAspectRatio="xMidYMid meet" />
                <div className={s.smInfo}>
                  <h6>current row · work_order</h6>
                  <div className={s.row}>
                    wo_no <b className={s.mono}>23P30027KMDA1</b>
                  </div>
                  <div className={s.row}>
                    status{' '}
                    <b className={`${s.cur} ${s.mono}`} data-id="smState">
                      OPEN
                    </b>
                  </div>
                  <div className={s.row}>
                    retry_count{' '}
                    <b className={s.mono} data-id="smRetry">
                      0
                    </b>
                  </div>
                  <div className={s.row}>
                    next_retry_ts{' '}
                    <b className={s.mono} data-id="smNext">
                      &#8212;
                    </b>
                  </div>
                </div>
                <div className={s.smCtrl}>
                  <button className={`${s.btn} ${s.primary}`} data-id="smStep">
                    &#9654; step transition
                  </button>
                  <button className={s.btn} data-id="smFail">
                    &#9889; inject failure
                  </button>
                  <button className={s.btn} data-id="smReset">
                    reset
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT: recursive query */}
            <div className={s.pane}>
              <div className={s.paneH}>
                <h3>
                  <span className={s.em}>WITH RECURSIVE</span> · {t.rec.title}
                </h3>
                <p className={s.mono}>bom_line(id PK, parent_id FK-&gt;id, component_no, qty_per)</p>
              </div>
              <div className={s.recTop}>
                <pre data-id="recSql" />
              </div>
              <div className={s.recCanvas}>
                <svg className={s.recSvg} data-id="recSvg" viewBox="0 0 560 300" preserveAspectRatio="xMidYMid meet" />
                <div className={s.lvlBadge}>
                  recursion depth: <b data-id="recDepth">0</b>
                </div>
                <div className={s.recCtrl}>
                  <button className={`${s.btn} ${s.primary}`} data-id="recRun">
                    &#9654; run recursive CTE
                  </button>
                  <button className={s.btn} data-id="recReset">
                    reset
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ============ FOOTER ============ */}
      <footer className={s.footer}>
        <div className={`${s.seg} ${s.accent}`} data-id="footView">
          01 · ERD
        </div>
        <div className={s.seg} data-id="footEngine">
          {t.models.mes.engine}
        </div>
        <div className={s.seg} data-id="footTbl">
          tables: --
        </div>
        <div className={s.spacer} style={{ flex: 1 }} />
      </footer>
    </div>
  )
}
