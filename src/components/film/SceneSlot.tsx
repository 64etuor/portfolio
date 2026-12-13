import { LazyScene } from '@/scenes/_host/LazyScene'
import { SceneClockContext, type SceneClock } from '@/scenes/_host/sceneClock'

/**
 * One double-buffer slot. Renders the ported React scene for `file` (or nothing if
 * the slot is blank / has no loader). Isolated behind an ErrorBoundary so one bad
 * scene can't kill the film. `running` mounts/runs the scene; `onReady` drives reveal.
 *
 * `clock`, when given, is the film's master SceneClock for whichever shot currently
 * occupies this slot — threaded down so the scene's own canvas/three harness reads
 * its `t` from the film's single wall-clock instead of a local elapsed accumulator.
 * That is what makes a late reveal show the correct instant instead of restarting.
 */
export function SceneSlot({
  file,
  running,
  onReady,
  clock,
}: {
  file: string | null
  running: boolean
  onReady: () => void
  clock?: SceneClock
}) {
  // Provider 는 시계가 없어도 늘 둔다 — 컷 직후 나가는 슬롯은 현재·다음 장면 어느 쪽도 아니라 clock 이 빠지는데,
  // 그때 트리 모양이 바뀌면 React 가 LazyScene 을 새로 마운트해 디졸브 중인 장면이 사라진다(컷마다 검은 프레임).
  return (
    <SceneClockContext.Provider value={clock ?? null}>
      <LazyScene file={file} running={running} onReady={onReady} />
    </SceneClockContext.Provider>
  )
}
