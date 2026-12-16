import { appIcon, isApp } from './mumuApps'
import * as T from 'three'
import { actions, type DeckPage, type DeckAction } from './mumuKeys'

export const accents = ['#ff9caf', '#75ebff', '#ffe386', '#d9aaff', '#96cfff', '#86ffc9']

export function displayTexture(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  return { ctx: canvas.getContext('2d')!, texture, material: new T.MeshBasicMaterial({ map: texture, toneMapped: false }) }
}

export function createKeyDisplays(displays: T.Mesh[], artwork: T.Texture) {
  const faces = displays.map((mesh) => {
    const face = displayTexture(128, 128)
    mesh.material = face.material
    return face
  })
  let last = ''
  function paint(page: DeckPage, active: DeckAction | null, playing: boolean, muted: boolean, progress: number) {
    const image = artwork.image as HTMLImageElement | null
    const signature = [page, active, playing, muted, !!image].join()
    if (last === signature && progress === 1) return
    last = progress === 1 ? signature : ''
    faces.forEach(({ ctx, texture }, i) => {
      const action = actions[page][i]
      const color = accents[i]
      ctx.fillStyle = '#090e16'
      ctx.fillRect(0, 0, 128, 128)
      ctx.save()
      ctx.translate(64, 64)
      const k = Math.min(1, progress * 1.6 - i * 0.11)
      ctx.scale(Math.max(0, k), Math.max(0, k))
      ctx.fillStyle = color
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      if (isApp(action)) appIcon(ctx, action)
      else if (page === 'WRITE' && image) {
        ctx.drawImage(image, (i % 3) * 128 + 2, Math.floor(i / 3) * 128 + 2, 124, 124, -62, -62, 124, 124)
      } else if (page === 'MEDIA') {
        const glyph = ['◀', playing ? 'Ⅱ' : '▶', '▶', '−', muted ? '×' : '♪', '+'][i]
        ctx.font = 'bold 80px system-ui'
        ctx.fillText(glyph, 0, 0)
        if (i === 0 || i === 2) ctx.fillRect(i === 0 ? -45 : 38, -31, 7, 62)
      } else {
        ctx.font = 'bold 47px monospace'
        ctx.fillText(action, 0, 2, 120)
        for (let b = 0; b < 7; b++) ctx.fillRect(-52 + b * 15, 45, 10, -6 - (((b + i) * 7) % 13))
      }
      ctx.restore()
      if (action === active) {
        ctx.strokeStyle = color
        ctx.lineWidth = 7
        ctx.beginPath()
        ctx.roundRect(4, 4, 120, 120, 16)
        ctx.stroke()
      }
      texture.needsUpdate = true
    })
  }
  return {
    paint,
    dispose() {
      for (const face of faces) face.texture.dispose()
    },
  }
}
