// 물건 위의 미리보기 — 캔버스 인쇄물(늘 있다)과, 그 위에 앉는 실제 페이지 사진(낮밤 · 언어마다 찍어 둔 것).
import * as THREE from 'three'
import { previewUrl, STACK_SHOT, type PreviewQuality } from '@/lib/desk/previews'
import type { ZoneId } from '../room'
import type { FlagId } from '../flag'
import type { ThemeId } from '../theme'
import { damp } from '../anim'
import { drawChecklist, drawGantt, drawOnePager, drawResume, drawScreen } from '../textures'
import { BOARD_SHOT_RATE, DAYNIGHT_S, FADE_SNAP, LOCALE_FADE_S } from './constants'
import type { Ctx } from './ctx'
import type { Frames } from './frames'
import type { PreviewLabels } from '.'

export function createShots(ctx: Ctx, frames: Frames) {
  const { opts, room, renderer } = ctx

  // ── 미리보기 인쇄물 ─────────────────────────────────────────
  let labels = opts.labels
  function drawPreviews() {
    const S = room.surfaces
    drawScreen(S.computer.previewCanvas, labels.filmTitle, labels.filmHint)
    drawGantt(S.poster.previewCanvas, labels.ganttTitle, labels.ganttKicker)
    drawOnePager(S.paper.previewCanvas, labels.name, labels.resumeHeading)
    drawResume(room.stack.canvas, labels.name, labels.resumeHeading)
    room.stack.tex.needsUpdate = true
    drawChecklist(S.clipboard.previewCanvas, labels.skillsHeading)
    for (const s of Object.values(S)) s.previewTex.needsUpdate = true
  }
  drawPreviews()

  // ── 미리보기 사진: 실제 페이지를 그 iframe 크기로 찍어 둔 것(scripts/capture-previews.ts) ─────
  // 저화질이 먼저 앉고 고화질이 오면 위로 겹쳐 스며든다(툭 바뀌지 않게). 다가가면 같은 자리 · 같은 크기의 iframe 이
  // 그 위로 겹쳐 켜지므로 사진 → 실물이 이어진다. 사진이 없으면(아직 안 찍음 · 실패) 캔버스 인쇄물이 남는다.
  const shotLoader = new THREE.ImageBitmapLoader()
  shotLoader.setOptions({ imageOrientation: 'flipY' })
  const shotCache = new Map<string, Promise<THREE.Texture | null>>()
  /** 영역마다 지금 붙은 사진(열쇠 · 화질) — 'stack' 은 전체 이력서 더미의 맨 위 장 */
  type ShotTarget = ZoneId | 'stack'
  const shotShown: Partial<Record<ShotTarget, { key: string; q: PreviewQuality }>> = {}
  let shotKey = ''
  let shotTheme = opts.theme
  let shotLocale = opts.locale
  function loadShot(url: string) {
    let p = shotCache.get(url)
    if (!p) {
      // ImageBitmap 은 내려받으며 다른 스레드에서 풀린다 — 다가가는 도중 큰 사진을 푸느라 프레임이 끊기지 않는다
      p = shotLoader.loadAsync(url).then(
        (bmp) => {
          const t = new THREE.Texture(bmp as ImageBitmap)
          t.flipY = false
          t.colorSpace = THREE.SRGBColorSpace
          t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
          t.needsUpdate = true
          // GPU 로 미리 올려 둔다 — 처음 그려지는 순간(대개 다가가는 중)에 올리느라 멈칫하지 않게
          renderer.initTexture(t)
          return t
        },
        () => null,
      )
      shotCache.set(url, p)
    }
    return p
  }
  let shotFade = 0
  /** 저화질 → 고화질은 짧게 스민다 */
  const SHARPEN_S = 0.45
  const shotGhosts: { z: ShotTarget; mesh: THREE.Mesh; mat: THREE.Material & { opacity: number }; t: number; dur: number }[] = []
  function dropShotGhost(g: (typeof shotGhosts)[number]) {
    g.mesh.parent?.remove(g.mesh)
    g.mat.dispose()
  }
  const shotMesh = (z: ShotTarget) => (z === 'stack' ? (room.stack.top as THREE.Mesh) : room.surfaces[z].preview)
  function shotGhost(z: ShotTarget, dur: number) {
    if (dur <= 0 || opts.reducedMotion || (z === 'board' && ctx.boardShot < 0.999)) return
    // 낮밤 · 언어로 넘어가는 긴 흐림이 아직 돌고 있으면 화질만 오르는 짧은 흐림은 얹지 않는다 — 긴 흐림을 걷어 내면
    // 옛 사진이 한 프레임에 사라진다(고화질이 저화질 바로 뒤에 오면 낮 사진이 툭 꺼지던 까닭). 고화질은 그 흐림 밑에서 조용히 바뀐다
    if (shotGhosts.some((g) => g.z === z && (1 - g.t) * g.dur > dur)) return
    for (let i = shotGhosts.length - 1; i >= 0; i--)
      if (shotGhosts[i].z === z) {
        dropShotGhost(shotGhosts[i])
        shotGhosts.splice(i, 1)
      }
    const src = shotMesh(z)
    const mat = (src.material as THREE.MeshStandardMaterial).clone()
    mat.transparent = true
    mat.depthWrite = false
    mat.polygonOffset = true
    mat.polygonOffsetFactor = -2
    mat.polygonOffsetUnits = -2
    const mesh = new THREE.Mesh(src.geometry, mat)
    mesh.renderOrder = src.renderOrder + 1
    mesh.raycast = () => {}
    src.add(mesh)
    shotGhosts.push({ z, mesh, mat, t: 0, dur })
  }
  function stepShotGhosts(dt: number) {
    for (let i = shotGhosts.length - 1; i >= 0; i--) {
      const g = shotGhosts[i]
      g.t = Math.min(1, g.t + dt / g.dur)
      g.mat.opacity = 1 - g.t * g.t * (3 - 2 * g.t)
      if (g.t >= 1) {
        dropShotGhost(g)
        shotGhosts.splice(i, 1)
      }
    }
    return shotGhosts.length > 0
  }
  function applyShot(z: ShotTarget, t: THREE.Texture) {
    if (z === 'stack') {
      const m = room.stack.topMat
      m.map = t
      m.userData.photo = true
      room.photoTint(m.color)
      m.needsUpdate = true
      ctx.dirty = true
      return
    }
    const m = room.surfaces[z].preview.material
    if (z === 'computer') m.emissiveMap = t
    else m.map = t
    m.needsUpdate = true
    frames.setLiveVisuals(z, frames.live[z])
    ctx.dirty = true
  }
  function showShot(z: ShotTarget, key: string, q: PreviewQuality, t: THREE.Texture) {
    if (shotKey !== key) return
    const cur = shotShown[z]
    if (q === 'lo' && cur?.key === key && cur.q === 'hi') return
    // 낮밤 · 언어가 바뀌어 다른 사진이 오면 이전 사진을 위에 얹어 흐려 없앤다. 화질만 오를 때도 짧게 스민다
    if (cur) shotGhost(z, cur.key !== key ? shotFade : SHARPEN_S)
    shotShown[z] = { key, q }
    applyShot(z, t)
  }
  /** 가까이 들여다보게 되는 것부터 — 출력 · 더미로 다가가는 종이가 먼저 또렷해진다 */
  const HI_ORDER: ShotTarget[] = ['paper', 'stack', 'clipboard', 'poster', 'board', 'computer']
  function syncShots() {
    const key = `${shotTheme}.${shotLocale}`
    if (key === shotKey) return
    shotKey = key
    const targets = Object.keys(room.surfaces) as ShotTarget[]
    targets.push('stack')
    const url = (z: ShotTarget, q: PreviewQuality) => previewUrl(z === 'stack' ? STACK_SHOT.id : z, shotTheme, shotLocale, q)
    // 저화질은 한꺼번에(작다), 고화질은 그 뒤에 둘씩 차례로 — 대역을 서로 뺏지 않는다
    const lows = targets.map((z) => loadShot(url(z, 'lo')).then((t) => t && showShot(z, key, 'lo', t)))
    void Promise.allSettled(lows).then(async () => {
      const queue = HI_ORDER.filter((z) => targets.includes(z))
      const worker = async () => {
        for (let z = queue.shift(); z; z = queue.shift()) {
          if (shotKey !== key) return
          const t = await loadShot(url(z, 'hi'))
          if (t) showShot(z, key, 'hi', t)
        }
      }
      await Promise.all([worker(), worker()])
    })
  }

  return {
    syncShots,
    setLabels(next: PreviewLabels) {
      // 인쇄물은 글자만으로 그려진다 — 글자가 같으면(만든 직후 · 테마만 바뀜) 큰 캔버스 다섯 장을 다시 그리고 올리지 않는다
      if ((Object.keys(next) as (keyof PreviewLabels)[]).every((k) => next[k] === labels[k])) return
      labels = next
      drawPreviews()
    },
    /** instant — 앞 사진을 흐려 없애지 않고 바로 바꾼다(멈춰 둔 사이 바뀐 낮 · 밤 · 언어로 다시 붙을 때) */
    setTheme(theme: ThemeId, instant = false) {
      // 같은 값이면 그대로 — 다시 붙인 뒤 받는 쪽이 같은 값으로 부를 때 바로 바꾼 사진을 흐림으로 되돌리지 않게
      if (theme === shotTheme) return
      shotTheme = theme
      shotFade = instant ? 0 : DAYNIGHT_S
      syncShots()
    },
    setLocale(next: FlagId, instant = false) {
      if (next === shotLocale) return
      shotLocale = next
      shotFade = instant ? 0 : LOCALE_FADE_S
      syncShots()
    },
    /** 바뀌기 전 사진이 흐려 사라지는 중이면 true */
    stepGhosts(dt: number) {
      if (!shotGhosts.length) return false
      stepShotGhosts(dt)
      return true
    },
    /** 보드로 다가가는 동안 사진이 스민다 · 물러나면 걷힌다 */
    stepBoard(dt: number) {
      const boardGoal = ctx.zone === 'board' ? 1 : 0
      if (ctx.boardShot === boardGoal) return false
      ctx.boardShot = opts.reducedMotion ? boardGoal : damp(ctx.boardShot, boardGoal, BOARD_SHOT_RATE, dt)
      if (Math.abs(ctx.boardShot - boardGoal) < FADE_SNAP) ctx.boardShot = boardGoal
      frames.setLiveVisuals('board', frames.live.board)
      return true
    },
    dispose() {
      for (const p of shotCache.values()) void p.then((t) => t?.dispose())
    },
  }
}
