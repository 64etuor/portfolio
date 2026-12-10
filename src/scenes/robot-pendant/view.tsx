import type { Ref, RefObject } from 'react'
import { SceneHost } from '../_host/SceneHost'
import s from './scene.module.css'
import type { RobotCopy } from './types'

interface DeviceViewProps {
  rootRef: RefObject<HTMLDivElement | null>
  canvasRef: Ref<HTMLCanvasElement>
  t: RobotCopy
}

export function DeviceView({ rootRef, canvasRef, t }: DeviceViewProps) {
  const b = t.body
  const k = t.skill
  return (
    <SceneHost className={s.root} bg="#0c0d0e">
      <div className="device" ref={rootRef}>
        <div className="contact">
          <b>SPOT_WLD · TEACH PENDANT</b>
        </div>
        <div className="faultflash" data-ref="faultflash" />

        <div className="harnessOv" data-ref="harnessOv">
          <div className="hx-top">
            <div className="hx-tt">{k.title}</div>
            <div className="hx-env">
              <span className="led c miniLed" />
              MODE: <span data-ref="hx-mode">T1</span> · OVR <span data-ref="hx-ovr">100%</span>
            </div>
            <div className="hx-close">x CLOSE</div>
          </div>
          <div className="hx-body">
            <div className="hx-left">
              <div className="hx-sec-h">
                {k.head} <b>×{k.pillars.length}</b>
              </div>
              <div className="hx-pillars">
                {k.pillars.map((p) => (
                  <div key={p.key} className="hx-pillar on" data-pillar={p.key}>
                    <span className="plamp" />
                    <div className="pmain">
                      <div className="pname">{p.name}</div>
                    </div>
                    <div className="pmap">{p.op}</div>
                  </div>
                ))}
              </div>

              <div className="hx-env-bar">
                <div className="hx-env-fill" data-ref="hxEnvFill" />
              </div>
              <div className="hx-env-cap">
                {k.coverage} <b data-ref="hxEnvPct">100%</b> · <b data-ref="hxEnvN">{k.pillars.length}</b> / {k.pillars.length}
              </div>
            </div>

            <div className="hx-right">
              <div className="hx-sec-h hxSecTight">READOUTS</div>
              <div className="hx-read moat">
                <div className="rt">SPOT WELD TEACH</div>
                <div className="rmono">{k.teachSeq}</div>
              </div>
              <div className="hx-read fail">
                <div className="rt">PLC SEQUENCE</div>
                <div className="rmono">{k.plcScope}</div>
              </div>
              <div className="hx-read hxReadAmber">
                <div className="rt">LIVE</div>
                <div className="rv hxLive">
                  MODE&nbsp;<b data-ref="hx-mode2">T1</b> · SPD OVR <b data-ref="hx-ovr2">100%</b>
                  <br />
                  FRAME <b data-ref="hx-frame2">WORLD</b> · SERVO <b data-ref="hx-servo2">ON</b>
                </div>
                <div className="rv hxInlineNote">{k.modes}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="inner">
          <div className="topbar">
            <div className="brand">
              <div className="logo">TP</div>
              <div className="nm">
                {b.brand}
                <small>PROG[SPOT_WLD]</small>
              </div>
            </div>
            <div className="lamps">
              <div className="lamp on" data-ref="l-run">
                <span className="led g" />
                RUNNING
              </div>
              <div className="lamp" data-ref="l-pause">
                <span className="led a" />
                PAUSED
              </div>
              <div className="lamp" data-ref="l-fault">
                <span className="led r" />
                FAULT
              </div>
              <div className="lamp on" data-ref="l-servo">
                <span className="led g" />
                SERVO
              </div>
              <div className="lamp on" data-ref="l-t1">
                <span className="led c" />
                <span data-ref="l-t1-label">T1</span>
              </div>
            </div>
          </div>

          <div className="leftcol">
            <div className="panel">
              <div className="phead">
                SOFT KEYS <b>F-MENU</b>
              </div>
              <div className="softkeys">
                <div className="skey k-sel active" data-soft="SELECT">
                  <span className="ic">SE</span>
                  <span className="lab">
                    SELECT<small>{b.softSelect}</small>
                  </span>
                </div>
                <div className="skey k-edit" data-soft="EDIT">
                  <span className="ic">ED</span>
                  <span className="lab">
                    EDIT<small>{b.softEdit}</small>
                  </span>
                </div>
                <div className="skey k-data" data-soft="DATA">
                  <span className="ic">DA</span>
                  <span className="lab">
                    DATA<small>{b.softData}</small>
                  </span>
                </div>
                <div className="skey k-reset" data-soft="RESET">
                  <span className="ic">RS</span>
                  <span className="lab">
                    RESET<small>{b.softReset}</small>
                  </span>
                </div>
                <div className="skey k-harness" data-soft="HARNESS">
                  <span className="ic">SK</span>
                  <span className="lab">
                    SKILL<small>{b.softSkill}</small>
                  </span>
                </div>
              </div>
            </div>
            <div className="panel programInfoPanel">
              <div className="phead">PROGRAM INFO</div>
              <div className="metaP">
                <div className="mrow">
                  <span className="k">PROG</span>
                  <span className="v amb">SPOT_WLD.TP</span>
                </div>
                <div className="mrow">
                  <span className="k">LINES</span>
                  <span className="v" data-ref="mi-lines">— / —</span>
                </div>
                <div className="mrow">
                  <span className="k">CURRENT</span>
                  <span className="v amb" data-ref="mi-cur">P[1]</span>
                </div>
                <div className="mrow">
                  <span className="k">GROUP</span>
                  <span className="v">GP1</span>
                </div>
                <div className="mrow">
                  <span className="k">UFRAME</span>
                  <span className="v">UF:1</span>
                </div>
                <div className="mrow">
                  <span className="k">UTOOL</span>
                  <span className="v">UT:1</span>
                </div>
                <div className="mrow">
                  <span className="k">PAYLOAD</span>
                  <span className="v">{b.payload}</span>
                </div>
                <div className="mrow">
                  <span className="k">CYCLE</span>
                  <span className="v" data-ref="mi-cyc">000124</span>
                </div>
                <div className="mrow">
                  <span className="k">ROBOT</span>
                  <span className="v">{b.robot}</span>
                </div>
                <div className="mrow">
                  <span className="k">PLC</span>
                  <span className="v">{b.plc}</span>
                </div>
                <div className="mrow skillSetRow">
                  <span className="k">SKILL SET</span>
                  <span className="v" data-ref="mi-skill">TOOL[01..18]</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lcdwrap">
            <div className="lcd">
              <div className="lcd-top">
                <span className="tt">SKILL</span>
                <span>
                  LINE <b data-ref="lt-line">0001</b>
                </span>
                <span data-ref="lcd-mode">JOINT</span>
                <span className="sp">
                  100% <span className="pct" data-ref="lt-ovr">OVR</span>
                </span>
                <span className="ltState" data-ref="lt-state">▶ RUNNING</span>
              </div>
              <div className="lcd-body lcdBodyRel">
                <div className="prog">
                  <div className="prog-scroll" data-ref="progScroll" />
                </div>
                <div className="detail" data-ref="detail" />
                <div className="log-strip" data-ref="logStrip" />
              </div>
              <div className="lcd-status">
                <div className="seg">
                  TOOL <b data-ref="st-tool">UT:1 [WELD-GUN]</b>
                </div>
                <div className="seg amb">
                  SPD <b data-ref="st-spd">100%</b>
                </div>
                <div className="seg">
                  MOTN <b data-ref="st-motn">FINE</b>
                </div>
                <div className="seg grow" data-ref="st-msg">{b.status}</div>
              </div>
            </div>
          </div>

          <div className="rightcol">
            <div className="panel viewportPanel">
              <div className="viewport">
                <canvas ref={canvasRef} className={s.c} />
                <div className="vp-ov">
                  <span className="tl" data-ref="vp-tl">VIEW · WORLD FRAME</span>
                  <span className="tr" data-ref="vp-pt">▸ AT P[1]</span>
                  <span className="bl" data-ref="vp-st">{b.viewport}</span>
                </div>
              </div>
            </div>

            <div className="panel dro">
              <div className="phead droHead">
                TCP POSITION <b data-ref="dro-frame">WORLD</b>
              </div>
              <div className="dro-grid">
                <div className="dro-cell x">
                  <div className="ax">X</div>
                  <div className="val" data-ref="d-x">0.0</div>
                  <div className="un">mm</div>
                </div>
                <div className="dro-cell y">
                  <div className="ax">Y</div>
                  <div className="val" data-ref="d-y">0.0</div>
                  <div className="un">mm</div>
                </div>
                <div className="dro-cell z">
                  <div className="ax">Z</div>
                  <div className="val" data-ref="d-z">0.0</div>
                  <div className="un">mm</div>
                </div>
                <div className="dro-cell">
                  <div className="ax">W</div>
                  <div className="val" data-ref="d-w">0.0</div>
                  <div className="un">deg</div>
                </div>
                <div className="dro-cell">
                  <div className="ax">P</div>
                  <div className="val" data-ref="d-p">0.0</div>
                  <div className="un">deg</div>
                </div>
                <div className="dro-cell">
                  <div className="ax">R</div>
                  <div className="val" data-ref="d-r">0.0</div>
                  <div className="un">deg</div>
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="phead">
                {b.jog} <b data-ref="jog-frame">WORLD</b>
              </div>
              <div className="jog">
                <div className="dpad">
                  <div className="jbtn up" data-jog="Y+">+Y</div>
                  <div className="jbtn dn" data-jog="Y-">−Y</div>
                  <div className="jbtn lf" data-jog="X-">−X</div>
                  <div className="jbtn rt" data-jog="X+">+X</div>
                  <div className="jbtn zp" data-jog="Z+">+Z</div>
                  <div className="jbtn zm" data-jog="Z-">−Z</div>
                  <div className="ctr">
                    JOG
                    <br />
                    1.0mm
                  </div>
                </div>
                <div className="jogside">
                  <div className="coordsel">
                    <div className="csel on" data-coord="WORLD">WORLD</div>
                    <div className="csel" data-coord="TOOL">TOOL</div>
                    <div className="csel" data-coord="JOINT">JOINT</div>
                  </div>
                  <div className="ovr">
                    <div className="ovr-top">
                      <span>SPEED OVR</span>
                      <b data-ref="ovr-val">100%</b>
                    </div>
                    <div className="ovr-bar" data-ref="ovrBar">
                      <div className="ovr-fill" data-ref="ovrFill" />
                    </div>
                    <div className="ovr-ticks">
                      <span>VFINE</span>
                      <span>25</span>
                      <span>50</span>
                      <span>100</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bottombar">
            <div className="fkeys">
              <div className="fk rew" data-act="rew">
                <span className="ico">⏮</span>
                <span className="ttl">REWIND</span>
                <span className="sub">BWD</span>
              </div>
              <div className="fk play active" data-act="play">
                <span className="ico">▶</span>
                <span className="ttl">PLAY</span>
                <span className="sub">CYCLE START</span>
              </div>
              <div className="fk pause" data-act="pause">
                <span className="ico">⏸</span>
                <span className="ttl">HOLD</span>
                <span className="sub">FEED HOLD</span>
              </div>
              <div className="fk step" data-act="step">
                <span className="ico">⏭</span>
                <span className="ttl">STEP</span>
                <span className="sub">FWD 1 LINE</span>
              </div>
            </div>
            <div className="cluster">
              <div className="modesw">
                <div className="ml">MODE SELECT KEY-SW</div>
                <div className="modes">
                  <div className="mode on" data-mode="T1">
                    T1<small>≤250mm/s</small>
                  </div>
                  <div className="mode" data-mode="T2">
                    T2<small>TEST FULL</small>
                  </div>
                  <div className="mode" data-mode="AUTO">
                    AUTO<small>{b.auto}</small>
                  </div>
                </div>
                <div className="servo on" data-ref="servoSw">
                  <div className="sw">
                    <div className="kn" />
                  </div>
                  <span className="slab" data-ref="servo-label">SERVO ON</span>
                </div>
              </div>
              <div className="estop" data-ref="estop">
                <div className="btn">
                  EMERGENCY
                  <br />
                  STOP
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="minitag">SPOT_WLD.TP · PLC SEQ · v2025.08</div>
        <div className="toast" data-ref="toast" />
      </div>
    </SceneHost>
  )
}
