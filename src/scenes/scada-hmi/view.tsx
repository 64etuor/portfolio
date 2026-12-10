'use client'

import { cx } from '../_host/dom-util'
import { SCM_AREA_MAX } from './constants'
import type { Resolved } from '../_host/copy'
import type { COPY } from './copy'
import {
  IO_KINDS,
  NAV_TABS,
  PV_DEFS,
  Q_DELTAS,
  SCM_AREA_CNT,
  SCM_PV_TAGS,
  SP_COLORS,
  SW_KINDS,
  TF_ITEM_STYLE,
  type TabId,
} from './data'
import type { AckPhase } from './types'

export interface HmiViewProps {
  t: Resolved<typeof COPY>
  activeTab: TabId
  ackPhase: AckPhase
  onTabChange: (id: TabId) => void
  onAck: () => void
  // DOM ref callbacks
  clkRef: React.RefCallback<HTMLDivElement>
  dateRef: React.RefCallback<HTMLDivElement>
  alarmMiniRef: React.RefCallback<HTMLDivElement>
  alarmFullRef: React.RefCallback<HTMLDivElement>
  sbAlmRef: React.RefCallback<HTMLElement>
  tk1fillRef: React.RefCallback<SVGRectElement>
  tk1waveRef: React.RefCallback<SVGRectElement>
  tk1pctRef: React.RefCallback<SVGTextElement>
  tk2fillRef: React.RefCallback<SVGRectElement>
  tk2waveRef: React.RefCallback<SVGRectElement>
  tk2pctRef: React.RefCallback<SVGTextElement>
  pump1Ref: React.RefCallback<SVGGElement>
  pump2Ref: React.RefCallback<SVGGElement>
  convBoxRef: React.RefCallback<SVGRectElement>
  weldBarRef: React.RefCallback<SVGRectElement>
  weldCtRef: React.RefCallback<SVGTextElement>
  uphRef: React.RefCallback<SVGTextElement>
  weldLedRef: React.RefCallback<SVGCircleElement>
  axLedRef: React.RefCallback<SVGCircleElement>
  tankLevelRef: (i: number) => React.RefCallback<HTMLDivElement>
  pvNumRef: (i: number) => React.RefCallback<HTMLSpanElement>
  riskTileRef: React.RefCallback<HTMLDivElement>
  trendRef: React.RefCallback<HTMLCanvasElement>
  trend2Ref: React.RefCallback<HTMLCanvasElement>
  trendInvRef: React.RefCallback<HTMLCanvasElement>
  trendScmRef: React.RefCallback<HTMLCanvasElement>
}

export function HmiView({
  t,
  activeTab,
  ackPhase,
  onTabChange,
  onAck,
  clkRef,
  dateRef,
  alarmMiniRef,
  alarmFullRef,
  sbAlmRef,
  tk1fillRef,
  tk1waveRef,
  tk1pctRef,
  tk2fillRef,
  tk2waveRef,
  tk2pctRef,
  pump1Ref,
  pump2Ref,
  convBoxRef,
  weldBarRef,
  weldCtRef,
  uphRef,
  weldLedRef,
  axLedRef,
  tankLevelRef,
  pvNumRef,
  riskTileRef,
  trendRef,
  trend2Ref,
  trendInvRef,
  trendScmRef,
}: HmiViewProps) {
  return (
    <div className="hmi">
      <div className="bezel">
        <div className="screen">
          <header className="bar">
            <div className="brand">
              <div className="logo" />
              <div>
                <h1>{t.title}</h1>
              </div>
            </div>
            <div className="hdr-block">
              <div className="k">Plant</div>
              <div className="v">{t.plant}</div>
            </div>
            <div className="hdr-block">
              <div className="k">Operator</div>
              <div className="v">OPERATOR · SCM TF</div>
            </div>
            <div className="hdr-spacer" />
            <div className="mode-pill">
              <span className="dot" />
              TF VIEW
            </div>
            <div className="clock">
              <div className="t mono" ref={clkRef}>
                --:--:--
              </div>
              <div className="d mono" ref={dateRef}>
                ----.--.--
              </div>
            </div>
          </header>

          <nav className="tabs">
            {NAV_TABS.map((tab) => (
              <button
                className={activeTab === tab.id ? 'active' : undefined}
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                type="button"
              >
                {t.tabs[tab.id]} <span className="tag">{tab.tag}</span>
              </button>
            ))}
          </nav>

          <div className={cx('alarm-banner', ackPhase === 'active' && 'active', ackPhase === 'cleared' && 'cleared')}>
            <div className="ico">
              {ackPhase === 'cleared' ? '*' : ackPhase === 'ramping' ? '+' : '!'}
            </div>
            <div className="msg">
              <div className="lvl">
                {t.banner[ackPhase].lvl}
              </div>
              <div className="txt">
                {t.banner[ackPhase].txt}
              </div>
            </div>
            <button className={cx('ack-btn', ackPhase === 'cleared' && 'ok')} disabled={ackPhase !== 'active'} onClick={onAck} type="button">
              {ackPhase === 'cleared' ? '* CLEARED' : ackPhase === 'ramping' ? t.banner.ramping.btn : t.banner.active.btn}
            </button>
          </div>

          {/* ── Overview ── */}
          <section className={cx('stage', activeTab === 'overview' && 'show')}>
            <div className="layout">
              <div>
                <div className="panel">
                  <div className="panel-h">
                    <div className="ttl">{t.mimic.title}</div>
                    <div className="tagid">MIM-001</div>
                  </div>
                  <div className="mimic-wrap">
                    <svg className="mimic" viewBox="0 0 1000 430" preserveAspectRatio="xMidYMid meet">
                      <defs>
                        <linearGradient id="tankG" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0" stopColor="#39d6ff" />
                          <stop offset="1" stopColor="#1a78a8" />
                        </linearGradient>
                        <linearGradient id="tankG2" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0" stopColor="#21d07a" />
                          <stop offset="1" stopColor="#0c8a4c" />
                        </linearGradient>
                        <linearGradient id="steelG" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0" stopColor="#3a4654" />
                          <stop offset="1" stopColor="#1a212a" />
                        </linearGradient>
                        <radialGradient id="lampG" cx="35%" cy="30%" r="75%">
                          <stop offset="0" stopColor="#fff" stopOpacity=".7" />
                          <stop offset="1" stopColor="#fff" stopOpacity="0" />
                        </radialGradient>
                        <pattern id="flowDash" width="24" height="6" patternUnits="userSpaceOnUse">
                          <rect width="24" height="6" fill="none" />
                          <rect width="12" height="6" fill="#39d6ff" opacity=".85" />
                        </pattern>
                        <clipPath id="clipTk1">
                          <rect x="6" y="6" width="78" height="108" rx="6" />
                        </clipPath>
                        <clipPath id="clipTk2">
                          <rect x="6" y="6" width="88" height="108" rx="6" />
                        </clipPath>
                      </defs>

                      <text x="14" y="22" fill="#7e8c99" fontFamily="'Share Tech Mono', 'Pretendard Variable', monospace" fontSize="11" letterSpacing="2">
                        INVENTORY TRANSFER FLOW · MANUFACTURING WH TO SALES WH
                      </text>

                      <g stroke="#2a333d" strokeWidth="7" fill="none">
                        <path d="M150 150 H300" />
                        <path d="M420 150 H560" />
                        <path d="M680 150 H820" />
                        <path d="M150 320 H300" />
                        <path d="M420 320 H560" />
                        <path d="M680 320 H820" />
                      </g>
                      <g stroke="url(#flowDash)" strokeWidth="3" fill="none" className="flow">
                        <path d="M150 150 H300" />
                        <path d="M420 150 H560" />
                        <path d="M680 150 H820" />
                        <path d="M150 320 H300" />
                        <path d="M420 320 H560" />
                        <path d="M680 320 H820" />
                      </g>

                      <g transform="translate(60,90)">
                        <rect x="0" y="0" width="90" height="120" rx="10" fill="url(#steelG)" stroke="#46535f" strokeWidth="2" />
                        <g clipPath="url(#clipTk1)">
                          <rect ref={tk1fillRef} x="6" y="60" width="78" height="60" fill="url(#tankG)" opacity=".9" />
                          <rect ref={tk1waveRef} x="6" y="58" width="78" height="6" fill="#9be8ff" opacity=".5" />
                        </g>
                        <rect x="0" y="0" width="90" height="120" rx="10" fill="none" stroke="#46535f" strokeWidth="2" />
                        <text x="45" y="-8" textAnchor="middle" fill="#dbe7f0" fontSize="11" fontWeight="700">
                          TK-01
                        </text>
                        <text x="45" y="138" textAnchor="middle" fill="#7e8c99" fontSize="9">
                          {t.mimic.tk1}
                        </text>
                        <text ref={tk1pctRef} x="45" y="65" textAnchor="middle" fill="#fff" fontFamily="'Share Tech Mono', 'Pretendard Variable', monospace" fontSize="13" fontWeight="400">
                          --%
                        </text>
                        <circle cx="78" cy="10" r="5" fill="#21d07a" className="led" stroke="#0c5a36" />
                      </g>

                      <g transform="translate(345,150)">
                        <circle r="34" fill="url(#steelG)" stroke="#46535f" strokeWidth="2" />
                        <g className="pump" ref={pump1Ref}>
                          <path d="M0 -22 A22 22 0 0 1 19 11 L0 0 Z" fill="#39d6ff" opacity=".85" />
                          <path d="M19 11 A22 22 0 0 1 -19 11 L0 0 Z" fill="#1a9ed0" opacity=".85" />
                          <path d="M-19 11 A22 22 0 0 1 0 -22 L0 0 Z" fill="#2ab6e8" opacity=".85" />
                        </g>
                        <circle r="6" fill="#0c1014" stroke="#46535f" />
                        <text x="0" y="52" textAnchor="middle" fill="#dbe7f0" fontSize="10" fontWeight="700">
                          MRP-S1
                        </text>
                        <circle cx="26" cy="-26" r="5" fill="#21d07a" className="led" />
                      </g>

                      <g transform="translate(560,95)">
                        <rect x="0" y="0" width="120" height="110" rx="8" fill="url(#steelG)" stroke="#46535f" strokeWidth="2" />
                        <text x="60" y="-8" textAnchor="middle" fill="#dbe7f0" fontSize="11" fontWeight="700">
                          {t.mimic.mfg}
                        </text>
                        <rect x="14" y="30" width="92" height="14" rx="3" fill="#0c1014" stroke="#3a4654" />
                        <rect ref={weldBarRef} x="16" y="32" width="20" height="10" rx="2" fill="#ffb020" />
                        <text x="60" y="66" textAnchor="middle" fill="#7e8c99" fontSize="9" fontFamily="'Share Tech Mono', 'Pretendard Variable', monospace">
                          {t.mimic.accuracy}
                        </text>
                        <text ref={weldCtRef} x="60" y="84" textAnchor="middle" fill="#39d6ff" fontSize="15" fontWeight="400" fontFamily="'Share Tech Mono', 'Pretendard Variable', monospace">
                          --
                        </text>
                        <circle ref={weldLedRef} cx="106" cy="10" r="5" fill="#ffb020" className="led" />
                      </g>

                      <g transform="translate(750,150)">
                        <rect x="-26" y="-14" width="52" height="28" rx="4" fill="url(#steelG)" stroke="#46535f" strokeWidth="2" />
                        <path d="M-14 -10 L0 0 L-14 10 Z M14 -10 L0 0 L14 10 Z" fill="#21d07a" />
                        <text x="0" y="32" textAnchor="middle" fill="#dbe7f0" fontSize="10" fontWeight="700">
                          V-203
                        </text>
                        <text x="0" y="-22" textAnchor="middle" fill="#21d07a" fontSize="8" fontFamily="'Share Tech Mono', 'Pretendard Variable', monospace">
                          OPEN
                        </text>
                      </g>

                      <g transform="translate(820,90)">
                        <rect x="0" y="0" width="100" height="120" rx="10" fill="url(#steelG)" stroke="#46535f" strokeWidth="2" />
                        <g clipPath="url(#clipTk2)">
                          <rect ref={tk2fillRef} x="6" y="80" width="88" height="40" fill="url(#tankG2)" opacity=".9" />
                          <rect ref={tk2waveRef} x="6" y="78" width="88" height="6" fill="#a6ffd0" opacity=".5" />
                        </g>
                        <rect x="0" y="0" width="100" height="120" rx="10" fill="none" stroke="#46535f" strokeWidth="2" />
                        <text x="50" y="-8" textAnchor="middle" fill="#dbe7f0" fontSize="11" fontWeight="700">
                          SLS-WH
                        </text>
                        <text x="50" y="138" textAnchor="middle" fill="#7e8c99" fontSize="9">
                          {t.mimic.sls}
                        </text>
                        <text ref={tk2pctRef} x="50" y="105" textAnchor="middle" fill="#fff" fontFamily="'Share Tech Mono', 'Pretendard Variable', monospace" fontSize="13" fontWeight="400">
                          --%
                        </text>
                        <circle cx="88" cy="10" r="5" fill="#21d07a" className="led" />
                      </g>

                      <g transform="translate(60,300)">
                        <rect x="0" y="0" width="240" height="40" rx="6" fill="url(#steelG)" stroke="#46535f" strokeWidth="2" />
                        <g fill="#0c1014" stroke="#46535f" strokeWidth="1.5">
                          <circle cx="22" cy="20" r="11" />
                          <circle cx="60" cy="20" r="11" />
                          <circle cx="98" cy="20" r="11" />
                          <circle cx="136" cy="20" r="11" />
                          <circle cx="174" cy="20" r="11" />
                          <circle cx="212" cy="20" r="11" />
                        </g>
                        <rect ref={convBoxRef} x="0" y="2" width="26" height="16" rx="2" fill="#ffd23f" />
                        <text x="120" y="58" textAnchor="middle" fill="#7e8c99" fontSize="9">
                          {t.mimic.conv}
                        </text>
                        <text ref={uphRef} x="120" y="-8" textAnchor="middle" fill="#dbe7f0" fontSize="10" fontWeight="400" fontFamily="'Share Tech Mono', 'Pretendard Variable', monospace">
                          {t.mimic.match} ----
                        </text>
                      </g>

                      <g transform="translate(345,320)">
                        <circle r="30" fill="url(#steelG)" stroke="#46535f" strokeWidth="2" />
                        <g className="pump" ref={pump2Ref}>
                          <path d="M0 -20 A20 20 0 0 1 17 10 L0 0 Z" fill="#21d07a" opacity=".85" />
                          <path d="M17 10 A20 20 0 0 1 -17 10 L0 0 Z" fill="#0e9a58" opacity=".85" />
                          <path d="M-17 10 A20 20 0 0 1 0 -20 L0 0 Z" fill="#16b86c" opacity=".85" />
                        </g>
                        <circle r="5" fill="#0c1014" stroke="#46535f" />
                        <text x="0" y="48" textAnchor="middle" fill="#dbe7f0" fontSize="10" fontWeight="700">
                          KBN-S2
                        </text>
                        <circle cx="22" cy="-22" r="5" fill="#21d07a" className="led" />
                      </g>

                      <g transform="translate(560,275)">
                        <rect x="0" y="0" width="260" height="90" rx="10" fill="url(#steelG)" stroke="#46535f" strokeWidth="2" />
                        <text x="130" y="-8" textAnchor="middle" fill="#dbe7f0" fontSize="11" fontWeight="700">
                          {t.mimic.ctr}
                        </text>
                        <g fontFamily="'Share Tech Mono', 'Pretendard Variable', monospace" fontSize="9">
                          <circle cx="30" cy="30" r="6" fill="#21d07a" className="led" />
                          <text x="44" y="34" fill="#c4d2dd">
                            {t.mimic.leds.purchasing}
                          </text>
                          <circle cx="100" cy="30" r="6" fill="#21d07a" className="led" />
                          <text x="114" y="34" fill="#c4d2dd">
                            {t.mimic.leds.sales}
                          </text>
                          <circle cx="165" cy="30" r="6" fill="#21d07a" className="led" />
                          <text x="179" y="34" fill="#c4d2dd">
                            {t.mimic.leds.mfg}
                          </text>
                          <circle cx="30" cy="58" r="6" fill="#39d6ff" className="led" />
                          <text x="44" y="62" fill="#c4d2dd">
                            {t.mimic.leds.planning}
                          </text>
                          <circle cx="100" cy="58" r="6" fill="#39d6ff" className="led" />
                          <text x="114" y="62" fill="#c4d2dd">
                            {t.mimic.leds.fiveS}
                          </text>
                          <circle ref={axLedRef} cx="165" cy="58" r="6" fill="#ffb020" className="led" />
                          <text x="179" y="62" fill="#c4d2dd">
                            {t.mimic.leds.erp}
                          </text>
                        </g>
                      </g>
                    </svg>
                  </div>
                </div>

                <div className="pv-strip">
                  {PV_DEFS.map((p, i) => (
                    <div className={cx('pv-tile', p.cls)} key={p.tag} ref={i === 4 ? riskTileRef : undefined}>
                      <div className="lbl">
                        <span>{t.pv[i].lbl}</span>
                        <span className="tg">{p.tag}</span>
                      </div>
                      <div>
                        <span className="num" ref={pvNumRef(i)}>
                          0.0
                        </span>
                        <span className="unit">{p.unit}</span>
                      </div>
                      <div className="sp">{t.pv[i].sp}</div>
                    </div>
                  ))}
                </div>

                <div className="panel inv-panel mt16">
                  <div className="panel-h">
                    <div className="ttl">{t.inv.title}</div>
                    <div className="tagid">WH-TF</div>
                  </div>
                  <div className="inv-grid">
                    <div className="inv-gauge role-card">
                      <div className="role-code">SCM TF · WH LOGISTICS</div>
                      <div className="role-title">{t.inv.roleTitle}</div>
                      <span className="micro-kpi">
                        <span className="muted">KPI</span> +17% TURN
                      </span>
                    </div>
                    <div className="inv-body">
                      <div className="inv-stat">
                        <span className="k">TF</span>
                        <span className="v">{t.inv.tfValue}</span>
                      </div>
                      <div className="inv-stat">
                        <span className="k">{t.inv.teamKey}</span>
                        <span className="v">{t.inv.teamValue}</span>
                      </div>
                      <div className="inv-stat">
                        <span className="k">{t.inv.problemKey}</span>
                        <span className="v">{t.inv.problemValue}</span>
                      </div>
                      <div className="inv-stat">
                        <span className="k">{t.inv.resultKey}</span>
                        <span className="v">
                          {t.inv.resultValue} <span className="micro-kpi">{t.inv.resultKpi}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="trend-box top-line">
                    <div className="trend-legend">
                      <span>
                        <i className="swatch-run" />
                        {t.inv.legendAdoption}
                      </span>
                      <span>
                        <i className="swatch-pv" />
                        {t.inv.legendAccuracy}
                      </span>
                    </div>
                    <canvas className="trendCanvas" height={160} ref={trendInvRef} width={900} />
                  </div>
                </div>

                <div className="panel mt16">
                  <div className="panel-h">
                    <div className="ttl">{t.trend.title}</div>
                    <div className="tagid">TRD-101</div>
                  </div>
                  <div className="trend-box">
                    <div className="trend-legend">
                      <span>
                        <i className="swatch-alarm" />
                        {t.trend.risk}
                      </span>
                      <span>
                        <i className="swatch-pv" />
                        {t.trend.accuracy}
                      </span>
                      <span>
                        <i className="swatch-sp" />
                        {t.trend.limit}
                      </span>
                    </div>
                    <canvas className="trendCanvas" height={200} ref={trendRef} width={900} />
                  </div>
                </div>
              </div>

              <aside>
                <div className="panel">
                  <div className="panel-h">
                    <div className="ttl">{t.setpoint.title}</div>
                    <div className="tagid">SP-KPI</div>
                  </div>
                  <div className="sp-list">
                    {t.setpoint.rows.map((item, i) => (
                      <div className="sp-row" key={item.nm}>
                        <span className="area-led" style={{ background: SP_COLORS[i], color: SP_COLORS[i] }} />
                        <div className="info">
                          <div className="nm">{item.nm}</div>
                          <div className="yr">{item.yr}</div>
                        </div>
                        <div className="val">
                          <div className="pv" style={{ color: SP_COLORS[i] }}>
                            {item.pv}
                          </div>
                          <div className="un">{item.un}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="panel mt16">
                  <div className="panel-h">
                    <div className="ttl">{t.recentAlarms}</div>
                    <div className="tagid">ALM-LOG</div>
                  </div>
                  <div className="alm-list" ref={alarmMiniRef} />
                </div>
              </aside>
            </div>
          </section>

          {/* ── Line 1 (IO) ── */}
          <section className={cx('stage', activeTab === 'line1' && 'show')}>
            <div className="panel">
              <div className="panel-h">
                <div className="ttl">{t.io.title}</div>
                <div className="tagid">IO-L01</div>
              </div>
              <div className="io-grid">
                {t.io.items.map((name, i) => (
                  <div className="io-tag" key={name}>
                    <span className="io-led" />
                    <span className="io-nm">{name}</span>
                    <span className="io-addr">%{IO_KINDS[i]}{String(i).padStart(3, '0')}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="gridrow">
              <div className="panel">
                <div className="panel-h">
                  <div className="ttl">{t.io.toolsTitle}</div>
                  <div className="tagid">SCM-STK</div>
                </div>
                <div className="io-grid">
                  {t.io.tools.map((name, i) => (
                    <div className="io-tag" key={name}>
                      <span className="io-led" />
                      <span className="io-nm">{name}</span>
                      <span className="io-addr">%{SW_KINDS[i]}{String(i).padStart(3, '0')}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* ── Quality (KPI) ── */}
          <section className={cx('stage', activeTab === 'quality' && 'show')}>
            <div className="panel">
              <div className="panel-h">
                <div className="ttl">{t.kpi.title}</div>
                <div className="tagid">KPI-001</div>
              </div>
              <div className="q-grid">
                {t.kpi.cards.map((q, i) => (
                  <div className="q-card" key={q.big}>
                    <div className="big">{q.big}</div>
                    <div className="cap">
                      {q.cap.map((line, j) => (
                        <span key={line}>
                          {j > 0 && <br />}
                          {line}
                        </span>
                      ))}
                    </div>
                    <div className="delta">{Q_DELTAS[i]}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="panel mt16">
              <div className="panel-h">
                <div className="ttl">{t.kpi.trendTitle}</div>
                <div className="tagid">KPI-TRD</div>
              </div>
              <div className="trend-box">
                <div className="trend-legend">
                  <span>
                    <i className="swatch-run" />
                    {t.kpi.turnover}
                  </span>
                  <span>
                    <i className="swatch-pv" />
                    {t.kpi.leadTime}
                  </span>
                </div>
                <canvas className="trendCanvas" height={200} ref={trend2Ref} width={900} />
              </div>
            </div>
          </section>

          {/* ── Alarms ── */}
          <section className={cx('stage', activeTab === 'alarms' && 'show')}>
            <div className="panel">
              <div className="panel-h">
                <div className="ttl">{t.events}</div>
                <div className="tagid">EVT-FULL</div>
              </div>
              <div className="alm-list" ref={alarmFullRef} />
            </div>
          </section>

          {/* ── History ── */}
          <section className={cx('stage', activeTab === 'history' && 'show')}>
            <div className="panel">
              <div className="panel-h">
                <div className="ttl">{t.history.title}</div>
                <div className="tagid">HIST-001</div>
              </div>
              <div className="hist">
                {t.history.rows.map((h) => (
                  <div className="hist-row" key={h.when}>
                    <div className="when">
                      {h.when}
                      <small>{h.sub}</small>
                    </div>
                    <div className="what">
                      <div className="role">{h.role}</div>
                      <div className="org">{h.org}</div>
                      <div className="body">{h.body}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="panel mt16">
              <div className="panel-h">
                <div className="ttl">{t.history.contactTitle}</div>
                <div className="tagid">COMM</div>
              </div>
              <div className="contact-bar">
                <span>
                  <span className="ic">◆</span>
                  {t.history.contact}
                </span>
              </div>
            </div>
          </section>

          {/* ── SCM TF ── */}
          <section className={cx('stage', activeTab === 'scmtf' && 'show')}>
            <div className="layout">
              <div>
                <div className="panel">
                  <div className="panel-h">
                    <div className="ttl">{t.scm.areasTitle}</div>
                    <div className="tagid">TF-PARA</div>
                  </div>
                  <div className="para-grid">
                    {t.scm.areas.map((area, i) => {
                      const cnt = SCM_AREA_CNT[i]
                      const pct = Math.round((cnt / SCM_AREA_MAX) * 100)
                      return (
                        <div className="para-tank" key={area.root}>
                          <div className="ph">
                            <span className="root">{area.root}</span>
                            <span className="nm">{area.nm}</span>
                          </div>
                          <div className="lvlwrap">
                            <div
                              className="lvl"
                              ref={tankLevelRef(i)}
                              style={{ height: '0%' }}
                            >
                              <div className="wave" />
                            </div>
                            <div className="cnt">{cnt}%</div>
                          </div>
                          <div className="cap">{t.scm.areaCap} · {pct}% lvl</div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="pv-strip">
                  {t.scm.pv.map((p, i) => (
                    <div className="pv-tile good" key={SCM_PV_TAGS[i]}>
                      <div className="lbl">
                        <span>{p.lbl}</span>
                        <span className="tg">{SCM_PV_TAGS[i]}</span>
                      </div>
                      <div>
                        <span className="num">{p.val}</span>
                        <span className="unit">{p.unit}</span>
                      </div>
                      <div className="sp">{p.sp}</div>
                    </div>
                  ))}
                </div>

                <div className="panel mt16">
                  <div className="panel-h">
                    <div className="ttl">{t.scm.trendTitle}</div>
                    <div className="tagid">TRD-TF</div>
                  </div>
                  <div className="trend-box">
                    <div className="trend-legend">
                      <span>
                        <i className="swatch-run" />
                        {t.scm.turnover}
                      </span>
                      <span>
                        <i className="swatch-pv" />
                        {t.scm.efficiency}
                      </span>
                      <span>
                        <i className="swatch-sp" />
                        {t.scm.target}
                      </span>
                    </div>
                    <canvas className="trendCanvas" height={200} ref={trendScmRef} width={900} />
                  </div>
                </div>
              </div>

              <aside>
                <div className="panel">
                  <div className="panel-h">
                    <div className="ttl">{t.scm.itemsTitle}</div>
                    <div className="tagid">TF-SP</div>
                  </div>
                  <div className="ssot-grid">
                    {t.scm.items.map((item, i) => (
                      <div className="ssot-row" key={item.nm}>
                        <span className="sl" style={{ background: TF_ITEM_STYLE[i].col, color: TF_ITEM_STYLE[i].col }} />
                        <div className="nm">
                          {item.nm}
                          <small>{item.sub}</small>
                        </div>
                        <div className="pv" style={{ color: TF_ITEM_STYLE[i].col }}>
                          {item.v}
                        </div>
                        <div className="sp">{TF_ITEM_STYLE[i].sp}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="panel mt16">
                  <div className="panel-h">
                    <div className="ttl">{t.scm.actionsTitle}</div>
                    <div className="tagid">ACT-Q</div>
                  </div>
                  <div className="gap-queue">
                    {t.scm.actions.map((item, i) => (
                      <div className="gap-item" key={item.lk}>
                        <span className="rk">#{i + 1}</span>
                        <span className="lk">
                          {item.lk}
                          <br />
                          <small>{item.sub}</small>
                        </span>
                        <span className="dep green">{t.scm.done}</span>
                        <span className="qd">RTN</span>
                      </div>
                    ))}
                  </div>
                </div>
              </aside>
            </div>
          </section>

          <footer className="statusbar">
            <div className="seg">
              <span className="l run-dot" />
              <b>RUN</b>
            </div>
            <div className="seg">
              {t.status.state}: <b className="green">{t.status.closed}</b>
            </div>
            <div className="seg">
              {t.status.review}: <b className="mono">TF WEEKLY</b>
            </div>
            <div className="seg">
              {t.status.open}:{' '}
              <b className="mono green" ref={sbAlmRef}>
                5
              </b>
            </div>
            <div className="seg">
              {t.status.node}: <b className="mono">SCM-TF-01</b>
            </div>
            <div className="seg hdr-spacer footer-note">{t.status.note}</div>
          </footer>
        </div>
      </div>
    </div>
  )
}
