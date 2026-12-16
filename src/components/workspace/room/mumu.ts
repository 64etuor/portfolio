import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { DESK_Y } from './constants'
import { tex } from '../textures'
import { blob, mesh, std, type Kit } from './kit'

// 외관 시안의 실루엣만 재현한 책상 소품 (cm).
export function buildMumu({ onDesk, blobTex, keep }: Kit) {
  const { body, texture } = makeMumu()
  keep(texture)
  onDesk(body, -55, 62, 0.15)
  onDesk(blob(blobTex, 14, 20, 0.6), -55, 62, 0.15).position.y += 0.07
  const hit = mesh(new THREE.BoxGeometry(10, 7, 15), new THREE.MeshBasicMaterial({ visible: false }), false, false)
  hit.position.y = 3.5
  hit.userData.action = 'mumu'
  body.add(hit)
  return { hit, tagAt: new THREE.Vector3(-55, DESK_Y + 8, 62) }
}

export function makeMumu() {
  const body = new THREE.Group()
  const black = std('#212125', 0.68)
  const key = std('#111215', 0.48)
  function box(w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material = black) {
    const part = mesh(new RoundedBoxGeometry(w, h, d, 2, 0.24), material)
    part.position.set(x, y, z)
    body.add(part)
    return part
  }
  box(8.6, 1.6, 14, 0, 0.8, 0)
  box(8.6, 1.9, 10.8, 0, 2, -1.6).rotation.x = 0.105
  for (let i = 0; i < 3; i++) {
    const knob = i === 2
    const button = mesh(new THREE.CylinderGeometry(0.85, 0.85, knob ? 1.4 : 0.8, 24), std(knob ? '#383634' : '#faf8ef', 0.6))
    button.position.set((i - 1) * 2.4, knob ? 2.3 : 2, 5.25)
    body.add(button)
  }
  const colors = ['#ffaec0', '#68e6de', '#fff29b', '#e4ccff', '#ace6ff', '#90ffc0']
  colors.forEach((color, i) => {
    const x = ((i % 3) - 1) * 2.15
    const z = i < 3 ? -0.65 : 1.6
    const y = 2.98 - (z + 1.6) * 0.105
    box(1.94, 0.45, 1.94, x, y, z, key).rotation.x = 0.105
    for (let j = -1; j <= 1; j++) box(0.17, 0.08, j ? 0.48 : 0.92, x + j * 0.27, y + 0.24, z, new THREE.MeshBasicMaterial({ color }))
  })
  const display = box(7.2, 4, 0.65, 0, 4.85, -4.5, key)
  display.rotation.x = -Math.PI / 6
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillRect(0, 0, 256, 128)
  ctx.strokeStyle = ctx.fillStyle = 'white'
  ctx.strokeRect(2, 2, 252, 124)
  ctx.font = 'bold 28px monospace'
  ctx.fillText('hello', 16, 46)
  ctx.fillText('world ♥', 16, 82)
  const texture = tex(canvas)
  display.add(mesh(new THREE.PlaneGeometry(5.8, 2.9).translate(0, 0, 0.33), new THREE.MeshBasicMaterial({ map: texture })))
  function tilt(degrees: number) {
    const angle = THREE.MathUtils.degToRad(degrees)
    display.rotation.x = angle - Math.PI / 2
    display.position.set(0, 3.47 + 2 * Math.sin(angle), -2.82 - 2 * Math.cos(angle))
  }
  tilt(60)
  return { body, texture, tilt }
}
