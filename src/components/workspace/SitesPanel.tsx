'use client'
// 스크래치 노트의 생각 풍선 — 카메라가 노트를 내려다보면 노트 쪽에서 작은 동그라미 셋이 차례로 떠오르고, 그 끝에 구름이 부풀어
// 그 안의 브라우저 창에 사이트가 실제로 뜬다(넓은 화면은 오른쪽, 좁은 화면은 아래).
// 사이트는 FHD 에 맞춰 만든 것이라 iframe 은 늘 1920×1080 으로 그리고 16:9 칸에 맞게 줄이기만 한다 — 크게 보기로 창이 넓어지는 동안에도
// 배율만 바뀌어 사이트가 다시 배치되지 않는다. 크게 보기에선 구름이 스러지고, 돌아와 판이 다 준 뒤에 새 크기로 다시 그려 피어난다.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { siteHost, SITE_FRAME, type DeskSite } from '@/lib/desk/sites'
import styles from './SitesPanel.module.css'

/** 닫을 때 풍선이 스러지는 시간(SitesPanel.module.css 의 data-leaving 전환과 같다) */
const LEAVE_MS = 400
/** 구름 그림이 판 밖으로 나올 수 있는 폭(px) — 둥근 몸통 + 혹. CSS 의 --cloud 와 같다 */
const PAD = 84

/** 판(w×h)을 품는 몽글몽글한 구름 — 네모가 아니라 둥근 몸통(초타원)을 두르고, 그 둘레에 크기가 제각각인 반원에 가까운 혹을 잇는다.
 *  창의 네 귀는 몸통 안에 들어온다(지수 4 · 반지름 1.05w/2 × 1.12h/2 면 판의 여백 46px 안쪽 귀가 안에 든다). 같은 크기면 늘 같은 모양 */
function cloudPath(w: number, h: number) {
  let s = 11
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
  const A = (w / 2) * 1.05
  const B = (h / 2) * 1.12
  const cx = w / 2 + PAD
  const cy = h / 2 + PAD
  // 몸통 둘레를 촘촘히 짚고 길이를 잰다
  const N = 360
  const ring: [number, number][] = []
  const len = [0]
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2 - Math.PI * 0.62
    const c = Math.cos(t)
    const sn = Math.sin(t)
    ring.push([cx + A * Math.sign(c) * Math.sqrt(Math.abs(c)), cy + B * Math.sign(sn) * Math.sqrt(Math.abs(sn))])
    if (i) len.push(len[i - 1] + Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]))
  }
  const per = len[N]
  const at = (d: number) => {
    let i = 1
    while (i < N && len[i] < d) i++
    const k = (d - len[i - 1]) / (len[i] - len[i - 1] || 1)
    return [ring[i - 1][0] + (ring[i][0] - ring[i - 1][0]) * k, ring[i - 1][1] + (ring[i][1] - ring[i - 1][1]) * k] as [number, number]
  }
  // 혹 — 큰 것 작은 것이 섞이게 간격을 흔든 뒤 둘레에 맞춰 늘인다
  const n = Math.max(9, Math.round(per / 128))
  const gaps = Array.from({ length: n }, () => 0.62 + rnd() * 0.76)
  const sum = gaps.reduce((a, b) => a + b, 0)
  const pts: [number, number][] = []
  let d = 0
  for (const g of gaps) {
    pts.push(at(d))
    d += (g / sum) * per
  }
  let path = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`
  for (let i = 0; i < n; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % n]
    const r = Math.hypot(b[0] - a[0], b[1] - a[1]) * (0.51 + rnd() * 0.05)
    path += `A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${b[0].toFixed(1)} ${b[1].toFixed(1)}`
  }
  return path + 'Z'
}

/** bar = 다른 물건 앞에 섰을 때와 같은 막대(「작업실」 단추 · 소리) — 모달은 맨 위 층이라 작업실의 막대가 덮이니 이 안에 그린다 */
export function SitesPanel({
  site,
  ko,
  open,
  arrived,
  onClose,
  bar,
}: {
  site: DeskSite
  ko: boolean
  open: boolean
  arrived: boolean
  onClose: () => void
  bar?: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const [full, setFull] = useState(false)
  const [loaded, setLoaded] = useState(false)
  /** 16:9 칸의 폭 */
  const [boxW, setBoxW] = useState(0)
  /** 구름을 그린 판의 크기 — 판이 커지고 주는 동안은 그대로 */
  const [cloud, setCloud] = useState({ w: 0, h: 0 })
  const moving = useRef(false)
  const panelSize = useRef({ w: 0, h: 0 })
  /** 닫히는 중 — 풍선이 스러진 뒤에 대화 상자를 닫는다(카메라는 그동안 이미 물러나기 시작했다) */
  const [leaving, setLeaving] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    setLeaving(!open)
  }

  useEffect(() => {
    const d = dialog.current!
    if (open) {
      if (!d.open) {
        d.showModal()
        // 첫 단추(닫기)가 아니라 대화 상자 자체에 초점 — 신호등에 초점 고리가 뜨지 않게. Tab 이면 첫 단추로 간다
        d.focus()
      }
      return
    }
    if (!d.open) return
    const t = window.setTimeout(() => {
      d.close()
      setLeaving(false)
      setFull(false)
      setLoaded(false)
    }, LEAVE_MS)
    return () => window.clearTimeout(t)
  }, [open])

  useLayoutEffect(() => {
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        if (e.target === screen.current) setBoxW(e.contentRect.width)
        else {
          panelSize.current = { w: (e.target as HTMLElement).offsetWidth, h: (e.target as HTMLElement).offsetHeight }
          if (!moving.current) setCloud(panelSize.current)
        }
      }
    })
    ro.observe(screen.current!)
    ro.observe(panel.current!)
    return () => ro.disconnect()
  }, [])

  const scale = boxW / SITE_FRAME.w
  const host = siteHost(site.url)
  const label = ko ? { full: '크게 보기', fit: '줄이기', close: '닫기', open: '새 탭에서 열기' } : { full: 'Expand', fit: 'Shrink', close: 'Close', open: 'Open in new tab' }

  return (
    <dialog
      ref={dialog}
      className={styles.sites}
      tabIndex={-1}
      aria-label={site.name}
      data-arrived={arrived ? '1' : undefined}
      data-full={full ? '1' : undefined}
      data-leaving={leaving ? '1' : undefined}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <span className={styles.tail} aria-hidden>
        <i />
        <i />
        <i />
      </span>
      <div
        ref={panel}
        className={styles.panel}
        onTransitionRun={(e) => {
          if (e.target === panel.current && e.propertyName === 'top') moving.current = true
        }}
        onTransitionEnd={(e) => {
          if (e.target !== panel.current || e.propertyName !== 'top') return
          moving.current = false
          setCloud(panelSize.current)
        }}
      >
        <div className={styles.bubble}>
          <svg className={styles.cloud} viewBox={`0 0 ${cloud.w + 2 * PAD} ${cloud.h + 2 * PAD}`} preserveAspectRatio="none" aria-hidden>
            {cloud.w > 0 && <path d={cloudPath(cloud.w, cloud.h)} vectorEffect="non-scaling-stroke" />}
          </svg>
          <div className={styles.window}>
            <header className={styles.bar}>
              <span className={styles.lights}>
                <button type="button" className={styles.close} onClick={onClose} aria-label={label.close} title={label.close}>
                  <svg viewBox="0 0 12 12" aria-hidden>
                    <path d="M3.8 3.8l4.4 4.4M8.2 3.8l-4.4 4.4" />
                  </svg>
                </button>
                <i className={styles.min} />
                <button type="button" className={styles.zoom} onClick={() => setFull((f) => !f)} aria-label={full ? label.fit : label.full} title={full ? label.fit : label.full}>
                  <svg viewBox="0 0 12 12" aria-hidden>
                    {full ? <path className={styles.fill} d="M6.7 2.6v2.7h2.7zM5.3 9.4V6.7H2.6z" /> : <path className={styles.fill} d="M3.3 8.7V5l3.7 3.7zM8.7 3.3V7L5 3.3z" />}
                  </svg>
                </button>
              </span>
              <a className={styles.address} href={site.url} target="_blank" rel="noopener noreferrer" aria-label={`${site.name} — ${label.open}`}>
                <svg className={styles.lock} viewBox="0 0 12 12" aria-hidden>
                  <rect x="2.6" y="5.4" width="6.8" height="5" rx="1.2" />
                  <path d="M4.1 5.4V4a1.9 1.9 0 0 1 3.8 0v1.4" />
                </svg>
                <span>{host}</span>
              </a>
              <span className={styles.spacer} />
            </header>
            <div ref={screen} className={styles.screen}>
              {/* 실제 사이트가 오기 전의 자리 — 같은 폭으로 찍은 첫 화면 */}
              <img className={styles.still} src={`/desk/sites/${site.id}.webp`} alt="" draggable={false} style={{ width: boxW }} />
              {open && arrived && (
                <iframe
                  className={styles.frame}
                  src={site.url}
                  title={site.name}
                  data-loaded={loaded ? '1' : undefined}
                  onLoad={() => setLoaded(true)}
                  allow="autoplay; fullscreen"
                  style={{ width: SITE_FRAME.w, height: SITE_FRAME.h, transform: `scale(${scale})` }}
                />
              )}
            </div>
          </div>
        </div>
      </div>
      {bar}
    </dialog>
  )
}
