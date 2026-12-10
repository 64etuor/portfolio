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
  // 저화질이 먼저 앉고 고화질이 오면 바뀐다. 다가가면 같은 자리 · 같은 크기의 iframe 이 그 위로 겹쳐 켜지므로
  // 사진 → 실물이 이어진다. 사진이 없으면(아직 안 찍음 · 실패) 캔버스 인쇄물이 남는다.
  const shotLoader = new THREE.TextureLoader()
  const shotCache = new Map<string, Promise<THREE.Texture | null>>()
  /** 영역마다 지금 붙은 사진(열쇠 · 화질) */
  const shotShown: Partial<Record<ZoneId, { key: string; q: PreviewQuality }>> = {}
  let shotKey = ''
  let shotTheme = opts.theme
  let shotLocale = opts.locale
  function loadShot(url: string) {
    let p = shotCache.get(url)
    if (!p) {
      p = shotLoader.loadAsync(url).then(
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace
          t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
          return t
        },
        () => null,
      )
      shotCache.set(url, p)
    }
    return p
  }
  let shotFade = 0
  const shotGhosts: { z: ZoneId; mesh: THREE.Mesh; mat: THREE.Material & { opacity: number }; t: number; dur: number }[] = []
  function dropShotGhost(g: (typeof shotGhosts)[number]) {
    g.mesh.parent?.remove(g.mesh)
    g.mat.dispose()
  }
  function shotGhost(z: ZoneId, dur: number) {
    if (dur <= 0 || opts.reducedMotion || (z === 'board' && ctx.boardShot < 0.999)) return
    for (let i = shotGhosts.length - 1; i >= 0; i--)
      if (shotGhosts[i].z === z) {
        dropShotGhost(shotGhosts[i])
        shotGhosts.splice(i, 1)
      }
    const src = room.surfaces[z].preview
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
  function applyShot(z: ZoneId, t: THREE.Texture) {
    const m = room.surfaces[z].preview.material
    if (z === 'computer') m.emissiveMap = t
    else m.map = t
    m.needsUpdate = true
    frames.setLiveVisuals(z, frames.live[z])
    ctx.dirty = true
  }
  function syncShots() {
    const key = `${shotTheme}.${shotLocale}`
    if (key === shotKey) return
    shotKey = key
    for (const z of Object.keys(room.surfaces) as ZoneId[])
      for (const q of ['lo', 'hi'] as const)
        void loadShot(previewUrl(z, shotTheme, shotLocale, q)).then((t) => {
          if (!t || shotKey !== key) return
          const cur = shotShown[z]
          if (q === 'lo' && cur?.key === key && cur.q === 'hi') return
          // 낮밤 · 언어가 바뀌어 다른 사진이 오면, 이전 사진을 위에 얹어 흐려 없앤다(화질만 오르면 그냥 바꾼다)
          if (cur && cur.key !== key) shotGhost(z, shotFade)
          shotShown[z] = { key, q }
          applyShot(z, t)
        })
    // 전체 이력서 더미의 맨 위 장 — 실제 /resume 첫 쪽 사진(없으면 캔버스 인쇄물이 남는다)
    let stackQ: PreviewQuality | null = null
    for (const q of ['lo', 'hi'] as const)
      void loadShot(previewUrl(STACK_SHOT.id, shotTheme, shotLocale, q)).then((t) => {
        if (!t || shotKey !== key || (q === 'lo' && stackQ === 'hi')) return
        stackQ = q
        room.stack.topMat.map = t
        room.stack.topMat.userData.photo = true
        room.stack.topMat.color.set('#ffffff')
        room.stack.topMat.needsUpdate = true
        ctx.dirty = true
      })
  }

  return {
    syncShots,
    setLabels(next: PreviewLabels) {
      labels = next
      drawPreviews()
    },
    setTheme(theme: ThemeId) {
      shotTheme = theme
      shotFade = DAYNIGHT_S
      syncShots()
    },
    setLocale(next: FlagId) {
      shotLocale = next
      shotFade = LOCALE_FADE_S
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
