// Decision OS — static JSX subtree extracted from Scene.tsx.
// Pure markup: no state. The imperative effect in Scene.tsx wires it up by
// id/class selectors against the ref container. Text comes from copy.ts (`t`).
import type { RefObject } from 'react'
import type { DecisionCopy } from './types'

export function DecisionOSView({ rootRef, t }: { rootRef: RefObject<HTMLDivElement | null>; t: DecisionCopy }) {
  return (
    <div className="wrap" ref={rootRef}>
      {/* TOP BAR */}
      <div className="topbar">
        <div className="brand">
          <div className="logo">
            <svg viewBox="0 0 36 36" fill="none">
              <circle cx="18" cy="9" r="3" fill="#4fd6c8" />
              <circle cx="10" cy="22" r="2.4" fill="#9fb0c4" />
              <circle cx="26" cy="22" r="2.4" fill="#9fb0c4" />
              <circle cx="26" cy="30" r="2" fill="#62768c" />
              <path d="M18 12 L10 19.5 M18 12 L26 19.5 M26 24.4 L26 28" stroke="#1f6058" strokeWidth="1.3" />
            </svg>
          </div>
          <h1>
            Decision <b>OS</b>
          </h1>
        </div>
        <div className="spacer" />
        <div className="stat-strip">
          <div className="chip">
            <span className="dot" />
            nodes <b id="cNodes">8</b>
          </div>
          <div className="chip">
            <span className="dot" />
            edges <b id="cEdges">9</b>
          </div>
          <div className="chip warn">
            <span className="dot" />
            hidden_dep <b id="cHidden">2</b>
          </div>
          <div className="chip">
            ledger <b id="cLedger">6</b>
          </div>
        </div>
        <div className="clock" id="clock">
          --:--:--
        </div>
      </div>

      {/* GRID */}
      <div className="grid">
        {/* CONTEXT SELECTOR */}
        <section className="panel" id="ctx">
          <div className="corner" />
          <div className="ph">
            <span className="tag">CONTEXT</span>
            <h2>{t.panels.ctx}</h2>
            <span className="pin" id="ctxPin">
              CYNEFIN
            </span>
          </div>
          <div className="seg" id="cynefinSeg">
            <button data-c="clear">CLEAR</button>
            <button data-c="complicated" className="on">
              COMPLICATED
            </button>
            <button data-c="complex">COMPLEX</button>
            <button data-c="chaotic">CHAOTIC</button>
          </div>
          <div className="ctx-card">
            <div className="k">{t.ctx.stacey}</div>
            <div className="v" id="staceyTxt" />
          </div>
          <div className="ctx-domain" id="ctxDomain" />
          <div className="ctx-stack">
            <div className="stack-lab">{t.ctx.methods}</div>
            <div className="stack-flow" id="stackFlow" />
          </div>
        </section>

        {/* DAG CANVAS */}
        <section className="panel" id="dag">
          <div className="corner" />
          <div className="ph">
            <span className="tag">CANONICAL DAG</span>
            <h2>{t.panels.dag}</h2>
          </div>
          <div className="dag-toolbar">
            <button className="btn primary" id="runBtn">
              <span className="led" />
              {t.dag.run}
            </button>
            <button className="btn" id="resetView">
              {t.dag.reset}
            </button>
            <button className="btn" id="pruneBtn">
              {t.dag.prune}
            </button>
            <div className="dag-legend">
              <span>
                <i style={{ background: 'var(--signal)' }} />
                decided
              </span>
              <span>
                <i style={{ background: 'var(--amber)' }} />
                deferred
              </span>
              <span>
                <i style={{ background: 'var(--violet)' }} />
                {t.dag.type1}
              </span>
              <span>
                <i style={{ background: 'var(--line3)' }} />
                proposed
              </span>
            </div>
          </div>
          <div className="canvas-shell" id="canvasShell">
            <svg id="dagSvg" />
            <div className="rankflag" id="rankFlag">
              {t.dag.rankFlag}
            </div>
            <div className="canvas-hud" id="dagHud">
              TREE
              <br />
              drag=pan · scroll=zoom
            </div>
            <div className="canvas-note">{t.dag.note}</div>
          </div>
        </section>

        {/* DETAIL (spans two rows) */}
        <section className="panel" id="detail">
          <div className="corner" />
          <div className="ph">
            <span className="tag">NODE</span>
            <h2>{t.panels.detail}</h2>
            <span className="pin" id="detRank">
              rank #1
            </span>
          </div>
          <div className="det-id" id="detId">
            decision · <b>D-—</b>
          </div>
          <div className="det-title" id="detTitle">
            —
          </div>
          <div className="det-state" id="detPills" />
          <div className="det-desc" id="detDesc">
            —
          </div>

          <div className="sect-lab">{t.detail.vd}</div>
          <div className="vd">
            <div className="vd-col pos">
              <div className="vh">
                <span className="sgn">▲</span>POSITIVE
              </div>
              <ul id="vdPos" />
            </div>
            <div className="vd-col neg">
              <div className="vh">
                <span className="sgn">▼</span>NEGATIVE
              </div>
              <ul id="vdNeg" />
            </div>
          </div>

          <div className="sect-lab">Magnitude</div>
          <div className="mag">
            <div className="mag-top">
              <div className="mf">
                magnitude = scale <b>×</b> reversibility
              </div>
              <div className="mval">
                <span id="magVal">—</span>
                <small> / 100</small>
              </div>
            </div>
            <div className="mag-bars">
              <div className="mbar">
                <span className="ml">scale</span>
                <div className="mt">
                  <div className="mfill scale" id="magScale" />
                </div>
                <span className="mn" id="magScaleN">
                  —
                </span>
              </div>
              <div className="mbar">
                <span className="ml">irreversibility</span>
                <div className="mt">
                  <div className="mfill rev" id="magRev" />
                </div>
                <span className="mn" id="magRevN">
                  —
                </span>
              </div>
            </div>
          </div>

          <div className="sect-lab">{t.detail.axes}</div>
          <div className="axes" id="axes" />

          <div className="sect-lab">{t.detail.reco}</div>
          <div className="reco">
            <div className="rl">
              RECOMMENDATION · <span id="recoCtx">COMPLICATED</span>
            </div>
            <div className="rt" id="recoTxt">
              —
            </div>
          </div>
        </section>

        {/* PIPELINE */}
        <section className="panel" id="pipe">
          <div className="corner" />
          <div className="ph">
            <span className="tag">DETERMINISTIC</span>
            <h2>{t.panels.pipe}</h2>
          </div>
          <div className="pl-stages">
            <div className="pl-stage" id="st0">
              <div className="sweep" />
              <div className="si">①</div>
              <div className="sn">GATE</div>
              <div className="sd">{t.pipe.gate}</div>
            </div>
            <div className="pl-stage" id="st1">
              <div className="sweep" />
              <div className="si">②</div>
              <div className="sn">SCORE</div>
              <div className="sd">{t.pipe.score}</div>
            </div>
            <div className="pl-stage" id="st2">
              <div className="sweep" />
              <div className="si">③</div>
              <div className="sn">CAP</div>
              <div className="sd">{t.pipe.cap}</div>
            </div>
            <div className="pl-stage" id="st3">
              <div className="sweep" />
              <div className="si">④</div>
              <div className="sn">TIEBREAK</div>
              <div className="sd">{t.pipe.tiebreak}</div>
            </div>
          </div>
          <div className="pl-rank">
            <div className="rh">
              <span className="nm">node</span>
              <span>gate</span>
              <span>score</span>
              <span>cap</span>
            </div>
            <div id="rankBody" />
          </div>
          <div className="pl-foot">
            <span className="hash">det_hash:</span>
            <span id="detHash">—</span>
          </div>
        </section>

        {/* LEDGER */}
        <section className="panel" id="ledg">
          <div className="corner" />
          <div className="ph">
            <span className="tag">APPEND-ONLY</span>
            <h2>{t.panels.ledger}</h2>
          </div>
          <div className="ledg-cols">
            <div className="ledg-list" id="ledgerList" />
            <div className="preserve">
              <div className="pgrp">
                <div className="ptitle" style={{ color: 'var(--amber)' }}>
                  <span className="d" style={{ background: 'var(--amber)' }} />
                  ASSUMPTIONS
                </div>
                <div id="prAssume" />
              </div>
              <div className="pgrp">
                <div className="ptitle" style={{ color: 'var(--blue)' }}>
                  <span className="d" style={{ background: 'var(--blue)' }} />
                  UNKNOWNS
                </div>
                <div id="prUnknown" />
              </div>
              <div className="pgrp">
                <div className="ptitle" style={{ color: 'var(--violet)' }}>
                  <span className="d" style={{ background: 'var(--violet)' }} />
                  OPEN_QUESTIONS
                </div>
                <div id="prOpen" />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* FOOTER */}
      <div className="footer">
        <div className="fid">Decision OS</div>
        <div className="fcontact">
          <span className="fc">
            <span className="d" />
            engine online
          </span>
        </div>
      </div>

      <div className="toast" id="toast" />
    </div>
  )
}
