// 첫 화면 「커피 오프닝」의 잔 채우기 — 커피 높이가 실제 로딩을 따라 오른다.
//
// 메인 스레드가 셰이더를 엮느라 몇 초씩 막혀도 멈춰 보이지 않게, 움직임은 모두 합성기가 돈다: 수면은 transform, 김은 opacity · transform
// (Web Animations — 한 번 걸어 두면 메인 스레드 없이 끝까지 간다). JS 는 단계가 넘어갈 때만 「다음 단계까지 이만큼, 이 시간에」를 새로 건다.
//
// 예측: 단계마다 전체 로딩 중 그 단계가 오는 몫(STAGE_AT)을 두고, 지금까지 걸린 시간으로 전체를 어림해 다음 단계가 올 때를 짐작한다.
// 다음 단계의 높이 조금 아래를 향해 그 시간보다 길게, 끝이 느려지는 곡선으로 간다 — 단계가 늦으면 천천히 계속 오르고(멈춰 보이지 않게),
// 일찍 오면 지금의 속도에서 이어 받아(곡선의 첫 기울기를 지금 속도에 맞춘다) 매끄럽게 따라잡는다. 다 서기 전엔 STAGE_CEIL 을 넘지 않는다.
//
// lean(소프트웨어 렌더러): 화면 합성도 WebGL 과 같은 CPU 를 쓰니, 쉼 없이 오르면 매 프레임 합성이 데우기를 몇 배로 늘인다.
// 또 그 GPU 프로세스는 데우는 동안 수 초~십수 초씩 화면을 거의 내지 못하고, 그 사이 합성기와 메인 스레드가 서로 다른 때의 값을 들고 있다
// (애니메이션을 바꿔 걸면 화면이 앞뒤로 오락가락한다). 그래서 데우는 동안엔 애니메이션 없이 정지 값만 조금씩 올린다 — 단계마다 한 칸,
// 그 사이엔 몇 초에 한 칸 아주 조금(화면이 그려질 때마다 늘 위로만 간다). 다 서면 그 자리에서 다음에 그려질 프레임부터 부드럽게 채운다.
//
// 시각은 문서 타임라인(document.timeline — performance.now() 와 같은 원점)이다. 애니메이션의 시작 시각을 구간의 t0 로 못 박는다 —
// 메인 스레드가 막힌 동안 타임라인이 서 있어서, 지연(delay)으로 맞추면 막힘이 풀린 뒤 곡선이 막힌 만큼 앞서 튄다.
// 단계는 그 단계를 알린 작업(셰이더 엮기 등 긴 작업)이 끝난 뒤에 받는다 — 그동안 합성기가 앞 구간을 계속 돌리고, 끝난 자리에서 이어 받는다.
import { OPENING_GEOMETRY, OPENING_STEAM } from '@/lib/desk/opening-geometry'
import { OPENING_BUCKETS, openingFile, type OpeningBucket } from '@/lib/desk/opening'
import type { EngineStage } from './engine'

/** 로딩의 단계 — chunk: 엔진 코드를 받음 · built ~ ready: 엔진이 알린다 */
export type PourStage = 'chunk' | EngineStage

/** 단계가 오는 때 — 전체 로딩 시간에 대한 몫(폰 · 데스크톱에서 잰 값의 가운데) */
const STAGE_AT: Record<Exclude<PourStage, 'ready'>, number> = { chunk: 0.1, built: 0.3, photos: 0.5, compiled: 0.62 }
const ORDER: PourStage[] = ['chunk', 'built', 'photos', 'compiled', 'ready']
/** 다 서기 전의 최고 높이(0..1) — 마지막 한 모금은 방이 다 섰을 때 */
const STAGE_CEIL = 0.93
/** 첫 페인트에서 JS 가 받기 전까지 CSS 가 홀로 붓는 몫 · 시간(Workspace.module.css --pour 와 같은 값) —
 *  엔진 코드를 받고 첫 긴 작업(방 짓기)이 끝날 때까지 멎지 않게 길게, 끝이 느려지는 곡선으로 */
const PREPOUR = { to: 0.14, ms: 7000, ease: [0.25, 0.55, 0.35, 1] as const }
/** 끝으로 채우기 — 남은 높이 1 을 채우는 데 걸리는 시간(ms, lean 은 그 배 — 오래 서 있던 잔이 한 번에 차 보이지 않게) ·
 *  최소 · 최대 · 첫 페인트부터 채움이 보이는 최소 시간(그만큼 이미 보였으면 더 끌지 않는다) */
const FINISH = { perFull: 1000, leanX: 2, min: 260, max: 1500, total: 900 }
/** lean — 단계마다 오르는 최대 높이 · 그 사이 조금씩 오르는 간격(ms) · 한 번에 오르는 높이 · 단계 사이 최대 칸 수 */
const LEAN = { stage: 0.08, every: 1800, dp: 0.012, n: 12 }

/** 첫 페인트의 CSS 붓기(Workspace.module.css) — CSS 모듈이 이름을 바꾼다(Workspace_openPour__xxxx). 넘겨받을 때 꼭 지운다 —
 *  남겨 두면 같은 transform 을 두 애니메이션이 잡아 새 구간이 합성기로 못 가고(메인 스레드가 막히면 잔이 선다) */
const POUR_CSS = /(^|_)openPour(_|$)/
const STEAM_CSS = /(^|_)openSteamPour(_|$)/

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
/** 층이 든 칸(.openStage[data-b]) */
const bucketOf = (el: HTMLElement) => (el.closest<HTMLElement>('[data-b]')?.dataset.b ?? 'wide') as OpeningBucket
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

/** 이 화면이 하드 로드로 열렸나(부트 스크립트가 표시를 남긴다) — 한 번만 읽는다(그 뒤 클라이언트 이동으로 다시 오면 그때부터 잰다) */
/** 하드 로드의 표시가 아직 남았나 — 읽기만 한다(첫 렌더가 하이드레이션인지, Workspace initialEntry) */
export const bootMarkPending = () => typeof (window as unknown as { __deskBoot?: number }).__deskBoot === 'number'

export function takeBootMark() {
  const w = window as unknown as { __deskBoot?: number }
  const hard = typeof w.__deskBoot === 'number'
  delete w.__deskBoot
  return hard
}

export type Pour = ReturnType<typeof createPour>

/**
 * root = 첫 화면 층(.opening). 보이는 칸(data-b)의 수면 · 김에 애니메이션을 건다. reduced = 움직임 줄이기(처음부터 가득, 붓지 않는다).
 * 시각은 문서 타임라인(ms) — 전체 로딩 시간의 어림은 하드 로드(hard = takeBootMark())면 문서를 연 때(0)부터, 클라이언트 이동이면 이 층이 선 때부터 잰다
 */
export function createPour(root: HTMLElement, reduced: boolean, hard: boolean) {
  const created = performance.now()
  const origin = hard ? 0 : created
  // 첫 페인트의 CSS 붓기가 어디까지 왔나 — 그 애니메이션의 시작 시각에서 읽는다(아직 시작 전이면 지금부터)
  let seg: Segment = { t0: created, dur: PREPOUR.ms, from: 0, to: PREPOUR.to, curve: PREPOUR.ease }
  for (const a of root.getAnimations({ subtree: true })) {
    if (a instanceof CSSAnimation && POUR_CSS.test(a.animationName) && typeof a.startTime === 'number') {
      seg = { ...seg, t0: Math.min(created, a.startTime) }
      break
    }
  }
  const firstPaint = seg.t0
  let disposed = false
  let reached = -1
  let total = 0
  let creep = 0
  let leanCreep = 0
  let finished = false
  let doneAt = 0
  let anims: Animation[] = []
  let lean = false

  /** 지금 구간의 곡선 — 구간이 바뀔 때만 새로 짓는다(pAt · vAt 은 자주 부른다) */
  let eased = { curve: seg.curve, fn: bezier(seg.curve) }
  const ease = () => (eased.curve === seg.curve ? eased : (eased = { curve: seg.curve, fn: bezier(seg.curve) })).fn
  const pAt = (t: number) => {
    const k = (t - seg.t0) / seg.dur
    return seg.from + (seg.to - seg.from) * ease().at(k)
  }
  /** 지금 속도(높이/ms) */
  const vAt = (t: number) => {
    const k = (t - seg.t0) / seg.dur
    if (k >= 1 || k < 0) return 0
    return ((seg.to - seg.from) / seg.dur) * ease().slope(k)
  }

  /** 지금 높이 · 속도에서 to 까지 dur(ms) 동안 — 첫 기울기를 지금 속도에 맞추고 끝은 멎는다(넘치지 않는다) */
  function go(to: number, dur: number) {
    const now = performance.now()
    const from = pAt(now)
    if (lean && !finished) return hold(now, to)
    const v = vAt(now)
    dur = Math.max(120, dur)
    const dp = to - from
    // 정규화한 첫 기울기 — 곡선 (x1, y1)의 y1/x1 이 이 값이 되게
    const slope0 = dp > 1e-6 ? Math.max(0, (v * dur) / dp) : 0
    const x1 = slope0 > 1 / 0.32 ? 1 / slope0 : 0.32
    const y1 = Math.min(1, slope0 * x1)
    const curve: Curve = [+x1.toFixed(4), +y1.toFixed(4), 0.36, 1]
    seg = { t0: now, dur, from, to, curve }
    apply()
  }
  /** lean — 애니메이션 없이 정지 값으로 둔다(다음에 그려지는 프레임에 그대로 뜬다) */
  function hold(now: number, p: number) {
    for (const a of anims) a.cancel()
    anims = []
    cancelCss()
    seg = { t0: now - 1, dur: 1, from: p, to: p, curve: [0, 0, 1, 1] }
    for (const el of root.querySelectorAll<HTMLElement>('[data-pour="liquid"]')) el.style.transform = liquidAt(bucketOf(el), p)
    for (const el of root.querySelectorAll<HTMLElement>('[data-pour="steam"]')) {
      el.style.opacity = String(steamOpacity(p))
      el.style.transform = steamAt(p)
    }
  }
  function cancelCss() {
    for (const a of root.getAnimations({ subtree: true })) if (a instanceof CSSAnimation && (POUR_CSS.test(a.animationName) || STEAM_CSS.test(a.animationName))) a.cancel()
  }

  /** 칸마다 층이 따로 있다(CSS 컨테이너 질의가 하나만 보인다) — 모두에 같은 구간을 건다. 화면을 돌려 칸이 바뀌어도 그대로 이어진다 */
  function apply() {
    for (const a of anims) a.cancel()
    anims = []
    // CSS 붓기(첫 페인트)는 넘겨받는다 — 같은 작업 안에서 지우고 새로 건다(한 프레임도 비지 않는다)
    cancelCss()
    const easing = `cubic-bezier(${seg.curve.join(',')})`
    const timing: KeyframeAnimationOptions = { duration: seg.dur, easing, fill: 'both' }
    for (const el of root.querySelectorAll<HTMLElement>('[data-pour="liquid"]')) {
      const eb = bucketOf(el)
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
    // 시작 시각을 구간의 t0 로 못 박는다(타임라인 시각) — 막힌 동안 서 있던 타임라인이 다시 가도 곡선이 앞서 튀지 않는다.
    // lean(마지막 채우기)은 못 박지 않는다 — 화면이 오래 멎어 있었을 수 있다. 다음에 실제로 그려지는 프레임에서 시작한다
    if (!lean) for (const a of anims) a.startTime = seg.t0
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

  /** lean — 다음 단계까지 몇 초에 한 칸씩 조금(단계마다 LEAN.n 칸까지) */
  function leanWait() {
    window.clearInterval(leanCreep)
    let n = 0
    leanCreep = window.setInterval(() => {
      if (finished || disposed || ++n > LEAN.n) return window.clearInterval(leanCreep)
      const p = pAt(performance.now())
      go(Math.min(STAGE_CEIL, p + LEAN.dp), 1)
    }, LEAN.every)
  }

  /** 단계 하나를 받는다 */
  function onStage(i: number, s: PourStage) {
    const now = performance.now()
    const at = STAGE_AT[s as Exclude<PourStage, 'ready'>]
    // 전체 시간 어림 — 단계가 오는 몫으로 나눈다(앞서 어림한 값과 반씩 섞어 들쭉날쭉하지 않게)
    const est = Math.max(1, now - origin) / at
    total = total ? (total + est) / 2 : est
    const next = ORDER[i + 1]
    const nextAt = next === 'ready' ? 1 : STAGE_AT[next as Exclude<PourStage, 'ready'>]
    const eta = Math.max(500, origin + nextAt * total - now)
    // 다음 단계 높이의 조금 아래로, 짐작한 시간보다 길게 — 끝이 느려져 단계가 늦어도 멈춰 보이지 않는다
    const p = pAt(now)
    const target = Math.min(STAGE_CEIL, Math.max(p + 0.01, nextAt * STAGE_CEIL * 0.97))
    if (lean) {
      // 한 칸만 — 크게 뛰어 보이지 않게(남은 몫은 다 선 뒤의 채우기가 부드럽게 맡는다)
      go(Math.min(target, p + LEAN.stage), 1)
      leanWait()
      return
    }
    go(target, eta * 1.5)
    keepCreeping()
  }

  if (reduced) {
    seg = { t0: performance.now(), dur: 1, from: 1, to: 1, curve: [0, 0, 1, 1] }
    finished = true
  }

  return {
    /** 로딩의 단계가 넘어갔다 — 순서가 뒤바뀌어 와도 앞선 단계만 받는다.
     *  now = 바로 받는다(부르는 쪽이 한 프레임 넘긴 뒤 긴 작업을 시작할 때 — 새 구간이 먼저 합성기에 넘어가게) */
    stage(s: PourStage, now = false) {
      if (finished) return
      const i = ORDER.indexOf(s)
      if (i <= reached || s === 'ready') return
      reached = i
      if (now) return onStage(i, s)
      // 이 단계를 알린 작업(뒤이어 셰이더를 엮는 긴 작업 등)이 끝난 뒤에 받는다 — 그동안은 합성기가 앞 구간을 그대로 돌린다
      window.setTimeout(() => !finished && !disposed && onStage(i, s), 0)
    },
    /** 소프트웨어 렌더러 — 지금 가던 길을 짧게 끊고, 이후로는 단계마다 한 걸음씩 */
    lean() {
      if (lean || finished) return
      const now = performance.now()
      lean = true
      window.clearTimeout(creep)
      // 지금 가던 자리에 세운다
      hold(now, pAt(now))
      leanWait()
    },
    /** 방이 다 섰다(또는 시한) — 남은 만큼 채운다. 가득 차기 early(ms) 전에 풀린다(받는 쪽이 김을 미리 피워 올리게) */
    finish(early = 0): Promise<void> {
      const left = () => new Promise<void>((r) => window.setTimeout(r, Math.max(0, doneAt - early - performance.now())))
      if (finished) return left()
      finished = true
      window.clearTimeout(creep)
      window.clearInterval(leanCreep)
      const now = performance.now()
      const p = pAt(now)
      // 남은 높이에 비례해(lean 은 더 천천히 — 오래 서 있던 잔이 한 번에 차 보이지 않게). 첫 페인트부터 채움이 보인 시간이 짧으면 그만큼 늘인다
      const byLeft = (1 - p) * FINISH.perFull * (lean ? FINISH.leanX : 1)
      const dur = Math.min(FINISH.max, Math.max(FINISH.min, byLeft, FINISH.total - (now - firstPaint)))
      go(1, dur)
      doneAt = performance.now() + dur
      return left()
    },
    dispose() {
      disposed = true
      window.clearTimeout(creep)
      window.clearInterval(leanCreep)
      for (const a of anims) a.cancel()
      anims = []
    },
  }
}

// ── Workspace 가 첫 화면 DOM 에 쓰는 도우미 ──

export const BUCKETS = Object.keys(OPENING_BUCKETS) as OpeningBucket[]
/** 첫 화면의 김 영상이 보여 주던 순간 → 엔진 김의 시각. 영상의 처음 이음 섞기 구간 앞 절반은 한 바퀴 뒤의 장면이 더 짙다 */
export function steamTimeAt(videoT: number) {
  const { t0, loop, blend } = OPENING_STEAM
  return t0 + (videoT < blend / 2 ? loop + videoT : videoT)
}
export const pctRect = (r: { x: number; y: number; w: number; h: number }) => ({ left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%` })
export const themed = (b: OpeningBucket, layer: 'plate' | 'liquid' | 'lip') => ({
  ['--l' as string]: `url(${openingFile('light', b, layer)})`,
  ['--d' as string]: `url(${openingFile('dark', b, layer)})`,
})

/** GPU 없이 그릴 때 첫 화면을 가볍게 — 김 영상은 멈춰 첫 장만 보이고, 점 셋도 멈춘다 */
export function leanOpeningDom(el: HTMLElement | null) {
  // 점 셋도 멈춘다 — GPU 없이 합성하면 쉼 없는 움직임이 데우기와 CPU 를 다툰다(docs/experiments/2026-12-12-coffee-opening-software-gpu.md)
  if (el) el.dataset.lean = '1'
  for (const v of el?.querySelectorAll<HTMLVideoElement>('video[data-steam]') ?? []) {
    v.dataset.lean = '1'
    v.pause()
    // 재생을 기다리지 않고 받은 첫 장을 멈춘 김으로 보인다
    if (v.readyState >= 2) v.dataset.on = '1'
    else v.addEventListener('loadeddata', () => (v.dataset.on = '1'), { once: true })
    const hold = () => (v.dataset.lean ? v.pause() : v.removeEventListener('playing', hold))
    v.addEventListener('playing', hold)
  }
}

/** 가득 채울 때 — leanOpeningDom 이 멈춘 김 영상을 다시 돌린다 */
export function unleanOpeningVideos(el: HTMLElement | null) {
  for (const v of el?.querySelectorAll<HTMLVideoElement>('video[data-lean]') ?? []) {
    delete v.dataset.lean
    if (v.dataset.src) v.play().catch(() => {})
  }
}
