// 첫 화면 「커피 오프닝」의 잔 채우기 — 커피 높이가 실제 로딩을 따라 오른다.
//
// 메인 스레드가 셰이더를 엮느라 몇 초씩 막혀도 멈춰 보이지 않게, 움직임은 모두 합성기가 돈다: 수면은 transform, 김은 opacity · transform
// (Web Animations — 한 번 걸어 두면 메인 스레드 없이 끝까지 간다). JS 는 단계가 넘어갈 때만 「다음 단계까지 이만큼, 이 시간에」를 새로 건다.
//
// 예측: 단계마다 전체 로딩 중 그 단계가 오는 몫(STAGE_AT)을 두고, 지금까지 걸린 시간으로 전체를 어림해 다음 단계가 올 때를 짐작한다.
// 다음 단계의 높이 조금 아래를 향해 그 시간보다 길게, 끝이 느려지는 곡선으로 간다 — 단계가 늦으면 천천히 계속 오르고(멈춰 보이지 않게),
// 일찍 오면 지금의 속도에서 이어 받아(곡선의 첫 기울기를 지금 속도에 맞춘다) 매끄럽게 따라잡는다. 다 서기 전엔 STAGE_CEIL 을 넘지 않는다.
//
// lean(소프트웨어 렌더러): 화면 합성도 WebGL 과 같은 CPU 를 쓰니, 쉼 없이 오르면 매 프레임 합성이 데우기를 몇 배로 늘인다 —
// 단계마다 짧게 한 걸음씩 오르고 그 사이엔 멈춘다.
import { OPENING_GEOMETRY } from '@/lib/desk/opening-geometry'
import type { OpeningBucket } from '@/lib/desk/opening'

/** 로딩의 단계 — chunk: 엔진 코드를 받음 · built ~ ready: 엔진이 알린다(EngineStage) */
export type PourStage = 'chunk' | 'built' | 'photos' | 'compiled' | 'ready'

/** 단계가 오는 때 — 전체 로딩 시간에 대한 몫(폰 · 데스크톱에서 잰 값의 가운데) */
const STAGE_AT: Record<Exclude<PourStage, 'ready'>, number> = { chunk: 0.1, built: 0.3, photos: 0.5, compiled: 0.62 }
const ORDER: PourStage[] = ['chunk', 'built', 'photos', 'compiled', 'ready']
/** 다 서기 전의 최고 높이(0..1) — 마지막 한 모금은 방이 다 섰을 때 */
const STAGE_CEIL = 0.93
/** 첫 페인트에서 JS 가 받기 전까지 CSS 가 홀로 붓는 몫 · 시간(Workspace.module.css openPour 와 같은 값) */
export const PREPOUR = { to: 0.08, ms: 2600, ease: [0.3, 0.6, 0.4, 1] as const }
/** 끝으로 채우는 최소 · 최대 시간 · 첫 페인트부터 채움이 보이는 최소 시간(ms) — 빠른 기기에서도 급히 차 보이지 않게 */
const FINISH = { min: 620, max: 1100, total: 900 }
/** lean 일 때 단계마다 한 걸음의 시간(ms) */
const LEAN_STEP_MS = 800

type Curve = readonly [number, number, number, number]

/** CSS cubic-bezier — 시각 k(0..1) → 진행, 그리고 그때의 기울기(d진행/dk) */
function bezier([x1, y1, x2, y2]: Curve) {
  const bx = (t: number) => ((1 - 3 * x2 + 3 * x1) * t + (3 * x2 - 6 * x1)) * t * t + 3 * x1 * t
  const by = (t: number) => ((1 - 3 * y2 + 3 * y1) * t + (3 * y2 - 6 * y1)) * t * t + 3 * y1 * t
  const dx = (t: number) => 3 * (1 - 3 * x2 + 3 * x1) * t * t + 2 * (3 * x2 - 6 * x1) * t + 3 * x1
  const dy = (t: number) => 3 * (1 - 3 * y2 + 3 * y1) * t * t + 2 * (3 * y2 - 6 * y1) * t + 3 * y1
  const solve = (k: number) => {
    let t = k
    for (let i = 0; i < 10; i++) {
      const d = dx(t)
      if (Math.abs(d) < 1e-6) break
      t = Math.min(1, Math.max(0, t - (bx(t) - k) / d))
    }
    return t
  }
  return {
    at: (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : by(solve(k))),
    slope: (k: number) => {
      const t = solve(Math.min(1, Math.max(0, k)))
      const d = dx(t)
      return d > 1e-6 ? dy(t) / d : 0
    },
  }
}

/** 높이 p(0 빈 잔 · 1 가득) → 층의 모습 */
function liquidAt(b: OpeningBucket, p: number) {
  const e = OPENING_GEOMETRY[b].liquid.empty
  const q = 1 - p
  return `translate(${(e.tx * q).toFixed(3)}%, ${(e.ty * q).toFixed(3)}%) scale(${(1 + (e.sx - 1) * q).toFixed(5)}, ${(1 + (e.sy - 1) * q).toFixed(5)})`
}
/** 김 — 잔이 찰수록 짙고 조금 크게 */
const steamOpacity = (p: number) => 0.16 + 0.84 * p
const steamAt = (p: number) => `scale(${(0.9 + 0.1 * p).toFixed(4)})`

/** 첫 페인트의 CSS 붓기에 쓸 값(p = 0 · PREPOUR.to) — 서버 HTML 의 인라인 변수 */
export function prepourVars(b: OpeningBucket) {
  return {
    liquid: { ['--p0' as string]: liquidAt(b, 0), ['--p1' as string]: liquidAt(b, PREPOUR.to) },
    steam: {
      ['--s0' as string]: String(steamOpacity(0)),
      ['--s1' as string]: String(steamOpacity(PREPOUR.to)),
      ['--k0' as string]: steamAt(0),
      ['--k1' as string]: steamAt(PREPOUR.to),
    },
  }
}

interface Segment {
  t0: number
  dur: number
  from: number
  to: number
  curve: Curve
}

export type Pour = ReturnType<typeof createPour>

/**
 * root = 첫 화면 층(.opening). 보이는 칸(data-b)의 수면 · 김에 애니메이션을 건다. reduced = 움직임 줄이기(처음부터 가득, 붓지 않는다).
 * 시각은 performance.now()(문서를 연 때부터 ms) — 첫 페인트의 CSS 붓기도 그때쯤 시작했다
 */
export function createPour(root: HTMLElement, reduced: boolean) {
  // 첫 페인트의 CSS 붓기가 어디까지 왔나 — 그 애니메이션의 시각에서 읽는다(없으면 0 에서)
  let seg: Segment = { t0: performance.now(), dur: PREPOUR.ms, from: 0, to: PREPOUR.to, curve: PREPOUR.ease }
  let firstPaint = performance.now()
  for (const a of root.getAnimations({ subtree: true })) {
    if (a instanceof CSSAnimation && a.animationName === 'openPour' && typeof a.currentTime === 'number') {
      seg = { ...seg, t0: performance.now() - a.currentTime }
      firstPaint = seg.t0
      break
    }
  }
  let reached = -1
  let total = 0
  let creep = 0
  let finished = false
  let doneAt = 0
  let anims: Animation[] = []
  let lean = false

  const pAt = (t: number) => {
    const k = (t - seg.t0) / seg.dur
    return seg.from + (seg.to - seg.from) * bezier(seg.curve).at(k)
  }
  /** 지금 속도(높이/ms) */
  const vAt = (t: number) => {
    const k = (t - seg.t0) / seg.dur
    if (k >= 1 || k < 0) return 0
    return ((seg.to - seg.from) / seg.dur) * bezier(seg.curve).slope(k)
  }

  /** 지금 높이 · 속도에서 to 까지 dur(ms) 동안 — 첫 기울기를 지금 속도에 맞추고 끝은 멎는다(넘치지 않는다) */
  function go(to: number, dur: number) {
    const now = performance.now()
    const from = pAt(now)
    const v = vAt(now)
    dur = Math.max(120, dur)
    const dp = to - from
    // 정규화한 첫 기울기 — 곡선 (x1, y1)의 y1/x1 이 이 값이 되게
    const slope0 = dp > 1e-6 ? Math.max(0, (v * dur) / dp) : 0
    const x1 = slope0 > 1 / 0.32 ? 1 / slope0 : 0.32
    const y1 = Math.min(1, slope0 * x1)
    const curve: Curve = [+x1.toFixed(4), +y1.toFixed(4), 0.36, 1]
    seg = { t0: now, dur, from, to, curve }
    apply(now)
  }

  /** 칸마다 층이 따로 있다(CSS 컨테이너 질의가 하나만 보인다) — 모두에 같은 구간을 건다. 화면을 돌려 칸이 바뀌어도 그대로 이어진다 */
  function apply(now: number) {
    for (const a of anims) a.cancel()
    anims = []
    // CSS 붓기(첫 페인트)는 넘겨받는다 — 같은 작업 안에서 지우고 새로 건다(한 프레임도 비지 않는다)
    for (const a of root.getAnimations({ subtree: true })) if (a instanceof CSSAnimation && /^openPour|^openSteamPour/.test(a.animationName)) a.cancel()
    const easing = `cubic-bezier(${seg.curve.join(',')})`
    const timing: KeyframeAnimationOptions = { duration: seg.dur, easing, fill: 'forwards', delay: seg.t0 - now }
    for (const el of root.querySelectorAll<HTMLElement>('[data-pour="liquid"]')) {
      const eb = (el.closest<HTMLElement>('[data-b]')?.dataset.b ?? 'wide') as OpeningBucket
      anims.push(el.animate([{ transform: liquidAt(eb, seg.from) }, { transform: liquidAt(eb, seg.to) }], timing))
    }
    for (const el of root.querySelectorAll<HTMLElement>('[data-pour="steam"]'))
      anims.push(
        el.animate(
          [
            { opacity: steamOpacity(seg.from), transform: steamAt(seg.from) },
            { opacity: steamOpacity(seg.to), transform: steamAt(seg.to) },
          ],
          timing,
        ),
      )
  }

  /** 다음 단계를 기다리는 동안 — 예상보다 늦으면 남은 몫의 일부로 천천히 더 오른다(멈춰 보이지 않게) */
  function keepCreeping() {
    window.clearTimeout(creep)
    creep = window.setTimeout(
      () => {
        if (finished) return
        const now = performance.now()
        const p = pAt(now)
        go(p + (STAGE_CEIL - p) * 0.3, Math.max(1800, seg.dur * 1.4))
        keepCreeping()
      },
      Math.max(400, seg.t0 + seg.dur * 0.72 - performance.now()),
    )
  }

  if (reduced) {
    seg = { t0: performance.now(), dur: 1, from: 1, to: 1, curve: [0, 0, 1, 1] }
    finished = true
  }

  return {
    /** 로딩의 단계가 넘어갔다 — 순서가 뒤바뀌어 와도 앞선 단계만 받는다 */
    stage(s: PourStage) {
      if (finished) return
      const i = ORDER.indexOf(s)
      if (i <= reached || s === 'ready') return
      reached = i
      const now = performance.now()
      const at = STAGE_AT[s as Exclude<PourStage, 'ready'>]
      // 전체 시간 어림 — 단계가 오는 몫으로 나눈다(앞서 어림한 값과 반씩 섞어 들쭉날쭉하지 않게)
      const est = now / at
      total = total ? (total + est) / 2 : est
      const next = ORDER[i + 1]
      const nextAt = next === 'ready' ? 1 : STAGE_AT[next as Exclude<PourStage, 'ready'>]
      const eta = Math.max(500, nextAt * total - now)
      // 다음 단계 높이의 조금 아래로, 짐작한 시간보다 길게 — 끝이 느려져 단계가 늦어도 멈춰 보이지 않는다
      const target = Math.min(STAGE_CEIL, Math.max(pAt(now) + 0.01, nextAt * STAGE_CEIL * 0.97))
      if (lean) {
        go(target, LEAN_STEP_MS)
        return
      }
      go(target, eta * 1.5)
      keepCreeping()
    },
    /** 소프트웨어 렌더러 — 지금 가던 길을 짧게 끊고, 이후로는 단계마다 한 걸음씩 */
    lean() {
      if (lean || finished) return
      lean = true
      window.clearTimeout(creep)
      const now = performance.now()
      go(Math.min(seg.to, pAt(now) + 0.02), LEAN_STEP_MS)
    },
    /** 방이 다 섰다(또는 시한) — 남은 만큼 채우고 가득 찼을 때 풀린다 */
    finish(): Promise<void> {
      if (finished) return new Promise((r) => window.setTimeout(r, Math.max(0, doneAt - performance.now())))
      finished = true
      window.clearTimeout(creep)
      const now = performance.now()
      const p = pAt(now)
      // 남은 높이에 비례해, 첫 페인트부터 채움이 보인 시간이 너무 짧지 않게
      const dur = Math.min(FINISH.max, Math.max(FINISH.min, 500 + 700 * (1 - p), FINISH.total - (now - firstPaint)))
      go(1, dur)
      doneAt = now + dur
      return new Promise((r) => window.setTimeout(r, dur))
    },
    dispose() {
      window.clearTimeout(creep)
      for (const a of anims) a.cancel()
      anims = []
    },
  }
}
