import * as THREE from 'three'
import { COFFEE_LEVEL, OPENING_DOF, type OpeningShot } from '@/lib/desk/opening'
import type { Ctx } from './ctx'
import type { Cam } from './camera'
import type { createDof } from './dof'

type Dof = ReturnType<typeof createDof>

/**
 * 찍는 스크립트(scripts/capture-coffee-opening.ts)의 손잡이 — ?opening-capture 일 때만 window.__deskOpening 에 단다(부르는 쪽이 먼저 프레임을 멈춘다).
 * 클로즈업 자세에서 빈 잔 · 가득 · 커피 수면만 · 김만을 그 자리에서 그려 캔버스를 읽고, 머그의 테두리 · 수면 · 김 판을 화면에 투영한다
 */
export function exposeCapture(ctx: Ctx, cam: Cam, dof: Dof) {
  const { room, scene, camera, renderer, canvas } = ctx
  const coffee = room.mug.coffee
  const steamMesh = room.steam.mesh
  /** only 에 든 것만 보이게 잠깐 숨긴다 */
  const isolate = (only: THREE.Object3D[], fn: () => void) => {
    const keep = new Set<THREE.Object3D>(only)
    const hidden: THREE.Object3D[] = []
    scene.traverse((o) => {
      if (keep.has(o) || !o.visible) return
      if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite) {
        hidden.push(o)
        o.visible = false
      }
    })
    try {
      fn()
    } finally {
      for (const o of hidden) o.visible = true
    }
  }
  const project = (p: THREE.Vector3) => {
    const v = p.clone().project(camera)
    return [((v.x + 1) / 2) * ctx.vw, ((1 - v.y) / 2) * ctx.vh]
  }
  const circle = (y: number, r: number, n = 96) => {
    const out: number[][] = []
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      out.push(project(room.mug.group.localToWorld(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r))))
    }
    return out
  }
  const api = {
    /** 구도를 바꿔 본다(null = 정해 둔 구도) */
    shot(s: OpeningShot | null) {
      cam.overrideShot(s)
      cam.step(0)
    },
    /** 그 자리에서 한 장 그려 PNG 로. what: full(가득 · 김 없음) · empty(빈 잔) · coffee(커피 수면만) · steam(김만, t = 김의 시각) · live(가득 + 김) */
    render(what: 'full' | 'empty' | 'coffee' | 'steam' | 'live', t?: number, sharp = false) {
      cam.step(0)
      room.steam.step(0, camera)
      if (t != null) room.steam.time = t
      const radius = sharp ? 0 : cam.dof.radius || OPENING_DOF.radius
      const draw = (hideScene = false) => {
        if (radius > 0) dof.render(radius, cam.dof.focus, OPENING_DOF.band, hideScene)
        else renderer.render(scene, camera)
      }
      const coffeeShown = coffee.visible
      const steamShown = steamMesh.visible
      try {
        if (what === 'full') {
          steamMesh.visible = false
          draw()
        } else if (what === 'empty') {
          steamMesh.visible = false
          coffee.visible = false
          draw()
        } else if (what === 'coffee') {
          steamMesh.visible = false
          isolate([coffee], () => draw())
        } else if (what === 'steam') {
          steamMesh.visible = true
          draw(true)
        } else draw()
      } finally {
        coffee.visible = coffeeShown
        steamMesh.visible = steamShown
      }
      return canvas.toDataURL('image/png')
    },
    /** 화면 좌표(CSS px)로 투영 — 입구 안쪽 테두리 · 높이별 커피 수면 · 김 판 네 모서리, 그리고 지금 화면 · 확대 */
    geometry(levels: number[] = [COFFEE_LEVEL.empty, COFFEE_LEVEL.full]) {
      cam.step(0)
      room.steam.step(0, camera)
      steamMesh.updateMatrixWorld(true)
      const g = steamMesh.geometry
      g.computeBoundingBox()
      const b = g.boundingBox!
      const steamCorners = [
        [b.min.x, b.min.y],
        [b.max.x, b.min.y],
        [b.max.x, b.max.y],
        [b.min.x, b.max.y],
      ].map(([x, y]) => project(steamMesh.localToWorld(new THREE.Vector3(x, y, 0))))
      return {
        vw: ctx.vw,
        vh: ctx.vh,
        zoom: camera.zoom,
        rim: circle(9, 3.6),
        levels: levels.map((h) => ({ h, pts: circle(h, 3.5) })),
        steam: steamCorners,
        steamTime: room.steam.time,
      }
    },
  }
  ;(window as unknown as { __deskOpening: typeof api }).__deskOpening = api
}
