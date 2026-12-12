// 방을 짓는 공용 도구 — 재질 · 메시 · 꼴 · 미리보기 평면 · 접지 그늘, 그리고 방 하나가 함께 쓰는 정리 목록 · 사진 로더.
import * as THREE from 'three'
import { drawBlob, tex } from '../textures'
import { DESK_Y } from './constants'

/** 물리 재질에만 있는 값 — 하나라도 쓰면 MeshPhysicalMaterial, 아니면 더 가벼운 MeshStandardMaterial(값이 같으면 보이는 건 같다) */
const PHYSICAL_ONLY = [
  'clearcoat',
  'sheen',
  'transmission',
  'thickness',
  'iridescence',
  'anisotropy',
  'dispersion',
  'specularIntensity',
  'specularColor',
  'ior',
  'attenuationColor',
]

export function std(color: string | number, roughness = 0.6, metalness = 0, extra: THREE.MeshPhysicalMaterialParameters = {}): THREE.MeshStandardMaterial {
  const params = { color, roughness, metalness, ...extra }
  if (Object.keys(extra).some((k) => PHYSICAL_ONLY.some((p) => k.startsWith(p)))) return new THREE.MeshPhysicalMaterial(params)
  return new THREE.MeshStandardMaterial(params as THREE.MeshStandardMaterialParameters)
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = cast
  m.receiveShadow = receive
  return m
}

/** 둥근 사각형 꼴(가운데 원점). */
export function rounded(w: number, h: number, r: number, cx = 0, cy = 0) {
  const s = new THREE.Shape()
  const x = cx - w / 2
  const y = cy - h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x + w, y + h - r)
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  s.lineTo(x + r, y + h)
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x, y + r)
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

/** 두 둥근 사각형 테두리를 잇는 띠(경사진 우물 벽) — a 는 za, b 는 zb 깊이 */
export function loftRing(a: THREE.Shape, b: THREE.Shape, za: number, zb: number, n = 160) {
  const pa = a.getSpacedPoints(n)
  const pb = b.getSpacedPoints(n)
  const pos: number[] = []
  const uv: number[] = []
  for (let i = 0; i <= n; i++) {
    pos.push(pa[i % n].x, pa[i % n].y, za, pb[i % n].x, pb[i % n].y, zb)
    uv.push(i / n, 0, i / n, 1)
  }
  const idx: number[] = []
  for (let i = 0; i < n; i++) {
    const o = i * 2
    idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** 실제 페이지가 켜질 구멍 — 색 0 · 알파 0 을 그대로 쓴다(앞의 물건은 깊이로 정상적으로 가린다). */
export function holeMesh(w: number, h: number, r = 0) {
  const m = new THREE.Mesh(
    r > 0 ? new THREE.ShapeGeometry(rounded(w, h, r), 6) : new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: false, opacity: 0, blending: THREE.NoBlending }),
  )
  m.visible = false
  m.renderOrder = 1
  return m
}

/** 미리보기 평면 — 실제 페이지가 켜지면 투명도로 사라진다. */
export function previewPlane(w: number, h: number, mat: THREE.MeshStandardMaterial, geo?: THREE.BufferGeometry) {
  const m = new THREE.Mesh(geo ?? new THREE.PlaneGeometry(w, h), mat)
  m.receiveShadow = true
  m.renderOrder = 2
  return m
}

/** 접지 그늘(바닥면에 눕힌 알파 얼룩). */
export function blob(blobTex: THREE.Texture, w: number, d: number, opacity = 0.55) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false, color: 0x000000 }))
  m.rotation.x = -Math.PI / 2
  m.renderOrder = 1
  return m
}

export type Kit = ReturnType<typeof createKit>

/** 실사 사진 하나 · 글꼴을 기다리는 최대 시간(ms) — 느린 망에서도 대개 몇 초. 넘기면 캔버스 결로 먼저 서고, 늦게 오면 그때 바꿔 끼운다 */
export const PHOTO_TIMEOUT_MS = 15000

/** 방 하나의 짓기 상태 — 물건마다의 빌더가 같은 root 에 얹고, 같은 목록에 정리할 것을 맡긴다. */
export function createKit(root: THREE.Group) {
  const disposables: { dispose(): void }[] = []
  /** 방을 치운 뒤(늦게 온 사진 등)에 맡겨지는 것은 곧바로 치운다 */
  let dead = false
  const keep = <T extends { dispose(): void }>(x: T) => {
    if (dead) x.dispose()
    else disposables.push(x)
    return x
  }
  const dispose = () => {
    dead = true
    for (const d of disposables) d.dispose()
    disposables.length = 0
  }
  // 시한을 넘겨 늦게 들어온 것(사진 · 글꼴) — 방이 이미 선 뒤라 엔진이 한 번 다시 그리게 알린다
  const lateFns: (() => void)[] = []
  const late = () => {
    if (!dead) for (const f of lateFns) f()
  }
  const onLate = (f: () => void) => {
    lateFns.push(f)
  }
  const blobTex = keep(tex(drawBlob(), false))
  // 실사 재질(Poly Haven, CC0 — public/textures). 그리는 동안은 캔버스로 만든 결이 먼저 깔리고,
  // 사진이 오면 그 자리에 바꿔 끼운다(room.ready 가 끝나면 엔진이 한 번 다시 그린다).
  // 사진은 ImageBitmap 으로 받는다 — 디코드가 메인 스레드 밖에서 끝나, GPU 로 올릴 때(엔진의 warm) 수백 ms 씩 멈추지 않는다.
  // ImageBitmap 은 올릴 때 뒤집기 · 색 변환을 못 하니 디코드할 때 뒤집고(flipY) 변환은 끈다(img 로 올릴 때와 같은 값)
  const BITMAP = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const
  const loader = new THREE.ImageBitmapLoader().setOptions(BITMAP)
  const fetchBitmap = (url: string) => loader.loadAsync(url) as Promise<ImageBitmap>
  const pending: Promise<void>[] = []
  // 같은 사진(oak_diff 는 책상 · 코르크 보드 틀이 함께 쓴다)은 한 번만 받고 한 번만 푼다. 반복 · 돌림만 다르면 텍스처를 복제해
  // 같은 원본(source)을 함께 쥔다 — GPU 에도 한 장만 올라간다(올리기 전에 복제하므로 다시 올리지 않는다)
  const bitmaps = new Map<string, Promise<ImageBitmap>>()
  const owners = new Map<string, THREE.Texture>()
  const textures = new Map<string, Promise<THREE.Texture>>()
  type PhotoOpts = { repeat?: [number, number]; rotation?: number }
  const loadPhoto = (url: string, srgb: boolean, opts: PhotoOpts) => {
    const key = JSON.stringify([url, srgb, opts.repeat ?? null, opts.rotation ?? 0])
    let p = textures.get(key)
    if (!p) {
      let b = bitmaps.get(url)
      if (!b) {
        b = fetchBitmap(url)
        bitmaps.set(url, b)
        b.then(
          (bitmap) => keep({ dispose: () => bitmap.close() }),
          () => {},
        )
      }
      p = b.then((bitmap) => {
        const owner = owners.get(url)
        const t = owner ? owner.clone() : new THREE.Texture(bitmap)
        if (!owner) owners.set(url, t)
        t.flipY = false
        t.needsUpdate = true
        keep(t)
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
        t.anisotropy = 16
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
        t.repeat.set(1, 1)
        t.center.set(0, 0)
        t.rotation = 0
        if (opts.repeat || opts.rotation) {
          t.wrapS = t.wrapT = THREE.RepeatWrapping
          if (opts.repeat) t.repeat.set(...opts.repeat)
          if (opts.rotation) {
            t.center.set(0.5, 0.5)
            t.rotation = opts.rotation
          }
        }
        return t
      })
      textures.set(key, p)
    }
    return p
  }
  /** fallback — 사진을 못 받았을 때 그 자리에 깔 캔버스 결(그때에만 그린다 — 크고 느린 그리기라 미리 해 두지 않는다).
   *  시한(PHOTO_TIMEOUT_MS)을 넘기면 fallback 으로 방을 세우되 받기는 끊지 않는다 — 늦게라도 오면 그때 사진으로 바꿔 끼운다(느린 망에서도 결국 같은 방) */
  const photo = (url: string, srgb: boolean, set: (t: THREE.Texture) => void, opts: PhotoOpts = {}, fallback?: () => void) => {
    pending.push(
      new Promise<void>((done) => {
        let settled = false
        const timer = window.setTimeout(() => {
          if (settled) return
          settled = true
          fallback?.()
          done()
        }, PHOTO_TIMEOUT_MS)
        loadPhoto(url, srgb, opts).then(
          (t) => {
            window.clearTimeout(timer)
            if (dead) return done()
            const wasLate = settled
            settled = true
            set(t)
            if (wasLate) late()
            done()
          },
          () => {
            /* 사진을 못 받으면 캔버스 결 */
            window.clearTimeout(timer)
            if (!settled) {
              settled = true
              fallback?.()
            }
            done()
          },
        )
      }),
    )
  }
  // 사진이 오기 전의 자리 — 1×1 중립 텍스처(흰 색 · 평평한 노멀). 사진이 들어와도 맵의 조합(셰이더 정의)이 그대로라 셰이더를 다시 짓지 않는다
  const pixel = (r: number, g: number, b: number) => {
    const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1)
    t.needsUpdate = true
    return keep(t)
  }
  const blank = { white: pixel(255, 255, 255), normal: pixel(128, 128, 255) }

  const onDesk = (o: THREE.Object3D, x: number, z: number, rotY = 0) => {
    o.position.set(x, DESK_Y, z)
    o.rotation.y = rotY
    root.add(o)
    return o
  }

  return { root, keep, dispose, late, onLate, blobTex, pending, photo, blank, onDesk }
}
