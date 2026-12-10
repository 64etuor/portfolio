import type { Resolved } from '../_host/copy'
import type { COPY } from './copy'
import { LINES, STOCK_ITEMS, SYSTEMS } from './data'
import s from './scene.module.css'

// DOM HUD — 텍스트는 React(copy), 위치/불투명도/숫자는 runtime 이 data-k 로 직접 갱신.
export function Hud({ t }: { t: Resolved<typeof COPY> }) {
  return (
    <div className={s.hud} aria-hidden>
      {/* 3D 앵커 라벨 */}
      {LINES.map((ln, i) => (
        <div key={ln.kind} className={s.anchor} data-k={`ln${i}`} style={{ opacity: 0 }}>
          <span className={s.floorTag}>{t.lines[i]}</span>
        </div>
      ))}
      <div className={s.anchor} data-k="wh" style={{ opacity: 0 }}>
        <span className={s.floorTag}>{t.warehouse}</span>
      </div>

      {STOCK_ITEMS.map((it, i) => (
        <div key={it.code} className={s.anchor} data-k={`stk${i}`} style={{ opacity: 0 }}>
          <span className={s.stock}>
            <b data-k={`stc${i}`}>0</b>
            <i>EA</i>
          </span>
        </div>
      ))}

      <div className={s.anchor} data-k="pn-erp" style={{ opacity: 0 }}>
        <div className={`${s.card} ${s.cardErp}`}>
          <div className={s.cardHead}>
            <span>{t.panels.erp.title}</span>
            <em>{t.panels.erp.sub}</em>
          </div>
          <div className={s.modules}>
            {t.erpModules.map((m, i) => (
              <span key={i} data-k={`erpm${i}`} data-on="0">
                {m}
              </span>
            ))}
          </div>
          <div className={s.log}>
            {[0, 1, 2].map((j) => (
              <div key={j} data-k={`erplog${j}`}>
                LOT-0000
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={s.anchor} data-k="pn-tablet" style={{ opacity: 0 }}>
        <div className={`${s.card} ${s.cardTab}`}>
          <div className={s.cardHead}>
            <span>{t.panels.tablet.title}</span>
            <em>{t.panels.tablet.sub}</em>
          </div>
          {LINES.map((ln, i) => (
            <div key={ln.kind} className={s.barRow}>
              <span>{t.lines[i]}</span>
              <div className={s.bar}>
                <div data-k={`tb${i}`} style={{ transform: 'scaleX(0)' }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={s.anchor} data-k="pn-barcode" style={{ opacity: 0 }}>
        <div className={`${s.card} ${s.cardBc}`}>
          <div className={s.cardHead}>
            <span>{t.panels.barcode.title}</span>
            <em>{t.panels.barcode.sub}</em>
          </div>
          {STOCK_ITEMS.map((it, i) => (
            <div key={it.code} className={s.stockRow}>
              <span className={s.code}>{it.code}</span>
              <span className={s.name}>{t.stock[i]}</span>
              <span className={s.qty}>
                <b data-k={`pc${i}`}>0</b> EA
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 고정 HUD */}
      <header className={s.head}>
        <h2 className={s.title}>{t.title}</h2>
      </header>

      <div className={s.systems}>
        {SYSTEMS.map((sy, i) => (
          <div key={sy.n} className={s.sys} data-k={`sys${i}`} data-on="0">
            <span className={s.sysN}>{sy.n}</span>
            <span>{t.systems[i]}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
