import { useCallback, useEffect, useRef, useState } from 'react'
import { ACTS } from './acts'
import { loaderFor } from '@/scenes/loaders'

/** Hard cap on how long any single shot can keep the audience on the OUTGOING
 * scene while it waits for its own paint — anchored to when `currentFile` itself
 * became current, not to whether it has made it into a slot yet. A contended main
 * thread (a heavy scene boot, a long GC) can delay BOTH the staging effect and this timer, but anchoring to the
 * file transition (not slot occupancy) means the cap still applies even if staging
 * itself never got a turn — the previous version returned early whenever the file
 * hadn't reached a slot yet, which is exactly the condition heavy contention causes. */
const SAFETY_MS = 2500

/** 슬롯 opacity transition 길이 — Film.tsx 가 이 값으로 디졸브하고, 나가는 장면이 다 걷히기 전에는 그 슬롯을 비우지 않는다. */
export const DISSOLVE_MS = 380

interface SceneBufferArgs {
  currentFile: string
  /** the scene after this one — staged into the hidden slot. null on the last beat. */
  nextFile: string | null
  reduced: boolean
  ready: boolean
}

interface SceneBuffer {
  slotFiles: [string | null, string | null]
  visibleSlot: number
  /** the current scene is "visible" only once the visible slot has painted it. */
  visible: boolean
  /** reveal a slot once its scene paints (onReady) */
  revealOnLoad: (i: number) => void
  /** bumps on each PICTURE cut (visible slot flips to a new scene); 0 = no cut yet. */
  cutId: number
}

/**
 * useSceneBuffer — the two-slot double-buffer reveal/blank logic.
 *
 * Two stable slots cross-fade between scenes. While one plays, the NEXT scene is
 * staged into the hidden slot as soon as the current cut settles — mounted but
 * frozen (`running=false`), so it paints a static frame (at the master clock's
 * current shot-local offset when a SceneClock is in scope — never a bare t=0) and
 * never subscribes to the rAF. That makes the following cut instant without
 * letting the scene run before it is seen.
 *
 * A slot is showable only once its scene has PAINTED, which it signals through
 * `onReady` → `revealOnLoad`. Holding a file is not the same as being ready: cutting
 * to a slot whose module is still in flight cross-fades to an empty slot, so the
 * picture goes dark and the scene pops in afterwards, out of sync with the cut flash.
 * A safety timer force-reveals after 5000ms if `onReady` never fires. Rewind/skip land
 * on a file in neither slot and fall back to load-on-cut.
 */
export function useSceneBuffer(args: SceneBufferArgs): SceneBuffer {
  const { currentFile, nextFile, reduced, ready } = args

  // Two stable iframe slots; we cross-fade between them.
  const [slotFiles, setSlotFiles] = useState<[string | null, string | null]>(() => [ACTS[0].scenes[0].file, null])
  const [visibleSlot, setVisibleSlot] = useState(0)
  // Bumps on each picture cut, so the flash overlay can be keyed off the very event
  // the audience sees. Bumped alongside setVisibleSlot (never in a follow-up effect)
  // so the flash and the cross-fade land in the SAME commit — a separate effect costs
  // a render and starts the flash a frame after the picture has already begun moving.
  const [cutId, setCutId] = useState(0)
  // Which file each slot has actually painted. Holding a file is not the same as being
  // ready to show it — this is what makes "reveal on paint" the only path to a cut.
  const [paintedFiles, setPaintedFiles] = useState<[string | null, string | null]>(() => [null, null])

  /** Cut the picture to slot `i`. No-op when it is already the visible one. */
  const cutTo = useCallback(
    (i: number) => {
      if (i === visibleSlot) return
      setVisibleSlot(i)
      setCutId((n) => n + 1)
    },
    [visibleSlot],
  )

  // The current scene is "visible" only once the visible slot both HOLDS it and has
  // PAINTED it. Holding alone is not enough — slot 0 holds the opening scene from the
  // first render, so a hold-only test would arm the clock before that scene exists and
  // spend its first few hundred ms on the module load.
  const visible = slotFiles[visibleSlot] === currentFile && paintedFiles[visibleSlot] === currentFile

  // Load the current scene into the hidden slot. The cut itself happens in
  // revealOnLoad (or the safety timer) — never here, because at this point the
  // incoming scene has not painted yet.
  // 렌더 중에 맞춘다(React 의 「prop 이 바뀌면 state 를 고친다」 패턴) — 이펙트에서 setState 하면
  // 한 번 더 커밋한 뒤에야 슬롯이 차서 한 장면 늦는다. 조건이 곧 거짓이 되니 다시 돌지 않는다.
  if (!reduced && ready) {
    const at = slotFiles.indexOf(currentFile)
    if (at < 0) {
      const n: [string | null, string | null] = [slotFiles[0], slotFiles[1]]
      n[visibleSlot ^ 1] = currentFile
      setSlotFiles(n)
    } else if (at !== visibleSlot && paintedFiles[at] === currentFile) {
      // Already loading in the hidden slot and painted (an onReady that landed before
      // the current scene became current) — cut now.
      setVisibleSlot(at)
      setCutId((n) => n + 1)
    }
  }

  // currentFile's own transition timestamp — stamped as soon as it changes,
  // independent of whether it has reached a slot yet. The safety timer below is
  // anchored to THIS, not to slot occupancy, so it still applies when a contended
  // main thread delays staging itself (see SAFETY_MS comment above).
  const currentSinceRef = useRef(0)
  useEffect(() => {
    currentSinceRef.current = performance.now()
  }, [currentFile])

  // Safety: if a scene's `onReady` never fires (load stall, or a contended main
  // thread starving it of a paint turn), force-reveal after a cap so the film
  // can't hang on the outgoing scene indefinitely. Acts even if the file hasn't
  // made it into a slot yet — it forces that too — so a late STAGE is covered,
  // not just a late PAINT.
  useEffect(() => {
    if (reduced || !ready || visible) return
    const elapsed = performance.now() - currentSinceRef.current
    const t = setTimeout(
      () => {
        setSlotFiles((prev) => {
          const at = prev.indexOf(currentFile)
          if (at >= 0) return prev
          const h = visibleSlot ^ 1
          const n: [string | null, string | null] = [prev[0], prev[1]]
          n[h] = currentFile
          return n
        })
        setPaintedFiles((prev) => {
          const at = slotFiles.indexOf(currentFile)
          const h = at >= 0 ? at : visibleSlot ^ 1
          if (prev[h] === currentFile) return prev
          const n: [string | null, string | null] = [prev[0], prev[1]]
          n[h] = currentFile
          return n
        })
        cutTo(slotFiles.indexOf(currentFile) >= 0 ? slotFiles.indexOf(currentFile) : visibleSlot ^ 1)
      },
      Math.max(0, SAFETY_MS - elapsed),
    )
    return () => clearTimeout(t)
  }, [reduced, ready, visible, currentFile, slotFiles, visibleSlot, cutTo])

  // Prefetch the NEXT shot's module as soon as it is known — before it is even
  // staged into a slot. `loaderFor` returns the same per-file loader `LazyScene`
  // uses, so calling it here just warms the chunk/module cache; it does not mount
  // anything. This trims the "module still loading" slice of a late reveal — it
  // does not by itself fix a reveal that is late because the main thread is busy.
  useEffect(() => {
    if (reduced || !ready || !nextFile) return
    loaderFor(nextFile)?.()
  }, [reduced, ready, nextFile])

  // Swap the outgoing scene in the hidden slot for the NEXT one as soon as the
  // current cut settles, so it is mounted and painted well before its own start
  // time arrives on the master clock (Film passes nextFile ahead of the cut by
  // design — see Film.tsx's schedule-driven nextFile).
  //
  // Loading only on-cut made every scene overrun its budget: the clock ran the full
  // `ms` from paint, then `advance()` fired, and the picture only moved once the
  // incoming scene had loaded — measured at +330ms per cut (+700ms for the heavy
  // beats), which reads as the film switching late. Staging ahead removes that gap
  // at the source instead of compensating for it in the clock.
  //
  // The staged scene mounts with running=false, so useSceneCanvas paints its static
  // frame at the clock's current shot-local offset (never t=0 once a SceneClock is
  // in scope) and never subscribes to the rAF — it cannot advance before it is seen.
  // nextFile is null on the last beat, which blanks the slot exactly as before.
  useEffect(() => {
    if (reduced || !ready) return
    const hidden = visibleSlot ^ 1
    if (slotFiles[hidden] === nextFile) return
    if (slotFiles[hidden] === currentFile) return
    // 컷 직후의 숨은 슬롯은 아직 디졸브 중인 나가는 장면이다 — 바로 갈아 끼우면 그 장면이 사라지고
    // 들어오는 장면은 아직 opacity 0 이라 한 프레임이 검게 비고, 다음 장면 마운트가 컷과 겹쳐 멈춘다.
    // 그래서 디졸브가 끝난 뒤에 스테이징한다. 첫 장면(컷 전)은 기다릴 것이 없으니 바로.
    const id = setTimeout(
      () => {
        setSlotFiles((prev) => {
          const h = visibleSlot ^ 1
          if (prev[h] === nextFile || prev[h] === currentFile) return prev
          const n: [string | null, string | null] = [prev[0], prev[1]]
          n[h] = nextFile
          return n
        })
        // The slot's previous occupant is gone — drop its paint mark so a later cut
        // can't treat the unmounted scene as showable. The incoming staged scene
        // re-marks itself when its own onReady fires.
        setPaintedFiles((prev) => {
          const h = visibleSlot ^ 1
          if (prev[h] == null) return prev
          const n: [string | null, string | null] = [prev[0], prev[1]]
          n[h] = null
          return n
        })
      },
      cutId === 0 ? 0 : DISSOLVE_MS,
    )
    return () => clearTimeout(id)
  }, [visibleSlot, currentFile, nextFile, reduced, ready, slotFiles, cutId])

  const revealOnLoad = (i: number) => {
    const f = slotFiles[i]
    if (f == null) return
    setPaintedFiles((prev) => {
      if (prev[i] === f) return prev
      const n: [string | null, string | null] = [prev[0], prev[1]]
      n[i] = f
      return n
    })
    if (f === currentFile) cutTo(i)
  }

  return { slotFiles, visibleSlot, visible, revealOnLoad, cutId }
}
