// 책장(블로그) — 창 아래 바닥에 놓인 낮은 원목 책장.
import * as THREE from 'three'
import { canvas, FONT_MONO, FONT_SERIF, rng } from '@/lib/desk/canvas'
import { drawWood, tex } from '../textures'
import { blob, mesh, std, type Kit } from './kit'
import type { Room } from '.'

export function buildShelf(kit: Kit): Room['shelf'] {
  const { root, keep, photo, blank, blobTex } = kit
  // 가운데 칸의 주황 책 한 권이 블로그다: 포인터가 오면 조금 빠져나오고, 누르면 쑥 뽑히며 블로그가 열린다.
  const shelf = new THREE.Group()
  const shelfPick: THREE.Object3D[] = []
  const SHW = 66
  const SHH = 86
  const SHD = 30
  const T = 2
  const walnut = std('#ffffff', 0.55, 0, { map: blank.white, clearcoat: 0.2, clearcoatRoughness: 0.5 })
  photo(
    '/textures/walnut_diff.webp',
    true,
    (t) => {
      walnut.map = t
      walnut.color.set('#a88466')
      walnut.needsUpdate = true
    },
    {},
    () => {
      walnut.map = keep(tex(drawWood(512, 256, '#8a6142', '#4e3321', 41)))
      walnut.needsUpdate = true
    },
  )
  const plank = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = mesh(new THREE.BoxGeometry(w, h, d), walnut)
    m.position.set(x, y, z)
    shelf.add(m)
    shelfPick.push(m)
    return m
  }
  plank(T, SHH, SHD, -SHW / 2 + T / 2, SHH / 2, 0)
  plank(T, SHH, SHD, SHW / 2 - T / 2, SHH / 2, 0)
  plank(SHW, T, SHD, 0, SHH - T / 2, 0)
  plank(SHW - T * 2, T, SHD, 0, 6, 0)
  plank(SHW - T * 2, T, SHD - 1, 0, 6 + (SHH - 6) / 2, 0)
  plank(SHW - T * 2, SHH - T, 0.8, 0, SHH / 2, -SHD / 2 + 0.4)
  plank(SHW - T * 2, 5, 1.2, 0, 2.5, SHD / 2 - 1.6) // 걸레받이 앞판
  // 책들
  const bookColors = ['#2f3e46', '#8c2f39', '#d9c9a3', '#3a5a40', '#6b4f3a', '#1d3557', '#c9ada7', '#264653', '#a26769', '#e9d8a6']
  const bookMats = bookColors.map((c) => std(c, 0.7))
  const bandMat = std('#c8a45a', 0.35, 0.6)
  const bookGeo = new THREE.BoxGeometry(1, 1, 1)
  const rb = rng(77)
  let blogBook: THREE.Object3D = shelf
  const fillRow = (y0: number, maxH: number, blogAt: number) => {
    let x = -SHW / 2 + T + 0.6
    const end = SHW / 2 - T - 0.6
    let i = 0
    while (x < end - 4) {
      const isBlog = i === blogAt
      const w = isBlog ? 4.6 : 1.8 + rb() * 2.6
      const h = isBlog ? maxH - 4 : maxH - 10 + rb() * 8
      const d = isBlog ? 21 : 17 + rb() * 5
      if (x + w > end) break
      // 줄 끝에 한 권쯤은 비스듬히 기대 둔다
      const lean = !isBlog && x + w > end - 9 && rb() > 0.4
      if (isBlog) {
        const c = canvas(64, 512)
        const g = c.getContext('2d')!
        g.fillStyle = '#c4572f'
        g.fillRect(0, 0, 64, 512)
        g.fillStyle = '#e9c27a'
        g.fillRect(0, 40, 64, 6)
        g.fillRect(0, 466, 64, 6)
        g.save()
        g.translate(32, 256)
        g.rotate(-Math.PI / 2)
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillStyle = '#fbf3e6'
        g.font = `600 34px ${FONT_SERIF}`
        g.fillText('BLOG', -60, 0)
        g.font = `500 15px ${FONT_MONO}`
        g.fillText('yanghapark', 90, 1)
        g.restore()
        const spine = keep(tex(c))
        const cover = std('#c4572f', 0.6)
        const m = mesh(new THREE.BoxGeometry(w, h, d), [cover, cover, cover, cover, std('#ffffff', 0.55, 0, { map: spine }), cover])
        // 축은 책의 앞 · 아래 모서리 — 손가락으로 윗머리를 걸어 당기면 이 모서리를 축으로 기울며 나온다
        const holder = new THREE.Group()
        holder.position.set(x + w / 2, y0, SHD / 2 - 1.5)
        m.position.set(0, h / 2, -d / 2)
        holder.add(m)
        shelf.add(holder)
        shelfPick.push(m)
        blogBook = holder
      } else {
        const m = mesh(bookGeo, bookMats[Math.floor(rb() * bookMats.length)])
        m.scale.set(w, h, d)
        if (lean) {
          // 윗모서리가 오른쪽 옆판에 닿게 기댄다(아랫모서리는 왼쪽으로 물러난다)
          const a = 0.3
          const cx = end - (w / 2) * Math.cos(a) - (h / 2) * Math.sin(a)
          m.rotation.z = -a
          // 기댄 책은 이웃 책과 겹치고 책등이 같은 평면이라 깊이가 다툰다(정점 계산이 조금만 달라져도 앞뒤가 뒤집힌다).
          // 0.02cm 앞뒤로 갈라 늘 보이던 대로 고정한다 — 아래 칸은 기댄 책이 앞, 위 칸(블로그 칸)은 이웃이 앞
          const dz = blogAt < 0 ? 0.02 : -0.02
          m.position.set(Math.max(x + w / 2, cx), y0 + (h / 2) * Math.cos(a) + (w / 2) * Math.sin(a), SHD / 2 - d / 2 - 2 + dz)
          x = end
        } else m.position.set(x + w / 2, y0 + h / 2, SHD / 2 - d / 2 - 2)
        shelf.add(m)
        shelfPick.push(m)
        if (rb() > 0.6) {
          const band = mesh(bookGeo, bandMat, false, false)
          band.scale.set(w + 0.05, 0.6, 0.2)
          band.position.set(0, 0.32, 0.5)
          band.scale.divide(m.scale)
          m.add(band)
        }
      }
      x += w + 0.15
      i++
    }
  }
  fillRow(7, 38, -1)
  fillRow(6 + (SHH - 6) / 2 + 1, 37, 5)
  // 위: 누운 책 몇 권과 작은 꽃병
  {
    let y = SHH
    for (let i = 0; i < 3; i++) {
      const h = 2.2 + rb() * 1.4
      const m = mesh(bookGeo, bookMats[(i * 3 + 2) % bookMats.length])
      m.scale.set(20 - i * 2.5, h, 14 - i)
      m.position.set(-14 + i * 0.6, y + h / 2, 2)
      m.rotation.y = (rb() - 0.5) * 0.2
      shelf.add(m)
      shelfPick.push(m)
      y += h
    }
    const vase = mesh(
      new THREE.LatheGeometry(
        [new THREE.Vector2(0, 0), new THREE.Vector2(3.4, 0.2), new THREE.Vector2(4.2, 5), new THREE.Vector2(2.2, 11), new THREE.Vector2(1.6, 14), new THREE.Vector2(2, 15)],
        28,
      ),
      std('#d8d2c4', 0.35, 0, { clearcoat: 0.6 }),
    )
    vase.position.set(16, SHH, 0)
    shelf.add(vase)
    shelfPick.push(vase)
    for (let i = 0; i < 3; i++) {
      const stem = mesh(new THREE.CylinderGeometry(0.15, 0.15, 16 + i * 3, 5), std('#6f7a4c', 0.8), false, false)
      stem.position.set(16 + (i - 1) * 0.8, SHH + 14 + (16 + i * 3) / 2 - 2, (i - 1) * 0.6)
      stem.rotation.z = (i - 1) * 0.18
      shelf.add(stem)
    }
  }
  const shelfBlob = blob(blobTex, SHW + 10, SHD + 12, 0.5)
  shelfBlob.position.set(0, 0.06, 2)
  shelf.add(shelfBlob)
  shelf.position.set(150, 0, SHD / 2 + 0.5)
  root.add(shelf)
  for (const o of shelfPick) o.traverse((x) => (x.userData.action = 'shelf'))

  return { pick: shelfPick, book: blogBook, tagAt: new THREE.Vector3(150, SHH + 32, SHD / 2) }
}
