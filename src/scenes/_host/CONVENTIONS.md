# Scene Module Conventions

Use this pattern for interactive scenes unless a scene has a specific reason to differ.

## Canonical Shape

`Scene.tsx` should be a thin orchestrator:

- Create refs and stable runtime state.
- Call host hooks such as `useSceneReady` and `useSceneCanvas`.
- Mount the runtime in effects.
- Render the view component.

The canonical runtime entry is:

```ts
const runtime = createRuntime(refs, state)
```

`createRuntime(refs, state): Runtime` should return named lifecycle and event methods, for example `mount()`, `cleanup()`, `tick(frame)`, or handlers used by `view.tsx`. A runtime may instead return a cleanup function when the scene only needs one effect lifecycle.

## SceneHost Ownership

Prefer `view.tsx` to own `<SceneHost>`. Most scenes follow that shape, and it keeps layout markup with the static JSX. If a scene needs host hooks or host-level canvas layering in `Scene.tsx`, keeping `<SceneHost>` in `Scene.tsx` is acceptable, but do not split host ownership across files.

## File Responsibilities

- `view.tsx`: static JSX, `SceneHost`, ref callback placement, visual structure.
- `draw.ts`: canvas, SVG, DOM string, and geometry render helpers.
- `runtime.ts`: mutable state, state machines, animation engines, timers, event listeners, lifecycle cleanup.
- `constants.ts`: static timing, sizing, labels, and tuning constants.
- `types.ts`: shared TypeScript types.
- `data.ts`: scene content, rows, nodes, labels, and deterministic data fixtures.

## Refs And Ctx Threading

Thread runtime dependencies explicitly through a `refs` or `ctx` object instead of closing over scattered locals. This makes ownership visible and keeps `Scene.tsx` small:

```ts
type RuntimeRefs = {
  rootRef: RefObject<HTMLDivElement | null>
  rowsRef: RefObject<Array<HTMLButtonElement | null>>
}
```

Watch for the pass-by-value-ref trap. Passing `countRef.current` gives a snapshot number; changes will not flow back to the caller. Wrap mutable numeric or boolean state in an object/ref and pass the wrapper:

```ts
// Good: runtime can mutate shared state.
const state = { count: 0 }
createRuntime(refs, state)

// Also good for React-owned mutable state.
const countRef = useRef(0)
createRuntime(refs, { countRef })
```

Every timer, interval, rAF, DOM listener, and delayed cleanup created by `runtime.ts` must be owned and cleared by the runtime cleanup path.

## 3D scenes (x-*) — file layout standard

New three.js scenes use this layout so they never need restructuring. Older x-* scenes predate it; match it when you touch them.

Every new 3D scene directory `src/scenes/<key>/` has exactly these files, each with ONE responsibility:

| file | owns | must NOT contain |
|---|---|---|
| `copy.ts` | `export const COPY = {...}` — every visible string as `l(ko, en)`; arrays for lists in the same order as data | logic, numbers that are data |
| `data.ts` | typed domain facts/fixtures (`as const` + exported types), `BG` colour, numeric facts (before/after, counts) | three.js, DOM, strings shown to users (those go in copy) |
| `model.ts` | pure functions over data: derived values, state machines, interaction reducers (e.g. recompute on input). No three.js, no DOM, no time. Unit-testable. | side effects |
| `timeline.ts` | ONE `TIMELINE` object of named beats in seconds (`{ intro: [0, 0.8], explode: [0.6, 2.2], settle: 4 }` …) + `phase(t)` helpers using `seg`/easing from `_host/three/helpers`. The ~4s settle frame is defined here. | magic numbers elsewhere |
| `build.ts` | three.js construction only: `build<Thing>(ctx, data)` factories returning typed handles `{ group, ...meshes }`; shared materials/geometries created once and reused; palette constants at top. | animation, timing, DOM |
| `runtime.ts` | `export function setup<Name>(ctx: ThreeContext, copy: Resolved<typeof COPY>): ThreeSetupResult` — wires build + model + timeline: `update(t, dt)` computes the whole frame **deterministically from t** (the harness relies on this for `?t=` frozen frames, film prestaging and still capture — never accumulate state from dt for the choreography; dt only for damped interaction smoothing), HUD writes via `setText/setStyle/setData/placeLabel/projectToScreen` from `_host/three/helpers` on `[data-hud=…]` elements, pointer listeners added on `ctx.container` and removed in `dispose`. | JSX, React |
| `Scene.tsx` | thin: `useCopy` + `useThreeScene((ctx) => setup<Name>(ctx, c), {...})` + `<SceneHost>` + static HUD JSX with `data-hud` hooks. Default export `Scene({ running = true, onReady, locale = 'ko' }: SceneProps)` exactly like src/scenes/x-weld-doe/Scene.tsx. | effects, timers, state for animation |
| `scene.module.css` | HUD/overlay styles only; use the type scale/fonts the x-* scenes use | — |

Rules:
- Optional extra files only for a genuinely separable unit (e.g. `geometry/robotArm.ts`), named for what they are. No `utils.ts` grab-bags, no duplicated helpers that already exist in `src/scenes/_host/` (check helpers.ts, math.ts, color.ts, palette.ts, random.ts first; use `fractHash`/seeded random, never `Math.random()` in the choreography).
- Types: no `any`, no non-null `!` except on refs guaranteed by mount; export the types other files consume from `data.ts`/`model.ts`.
- Each file starts with a 1–3 line Korean comment saying what it owns (match the repo's comment style).
- Keep files < ~400 lines; split build.ts by object if it grows.
- Interaction state lives in a small object in runtime (or a reducer in model.ts), never in React state.
- Reduced motion: runtime reads `matchMedia('(prefers-reduced-motion: reduce)')` once and renders the settle frame (`TIMELINE.settle`) statically, interactions still work.
