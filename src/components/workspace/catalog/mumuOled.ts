import type { MumuKey } from './mumuKeys'
import * as T from 'three'

const labels: Record<MumuKey, string> = {
  talk: 'TALK',
  voice: 'VOICE',
  notes: 'NOTES',
  polish: 'POLISH',
  copy: 'COPIED',
  send: 'SENT',
  chatgpt: 'LISTENING',
  keyboard: 'KEYBOARD',
  volume: 'VOLUME',
}
const symbols = { talk: '•••', notes: '≡', polish: '✦', copy: '✓', send: '➤', keyboard: '⌨' }
export function createOled(welcome: T.Mesh) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  const screen = new T.Mesh(new T.PlaneGeometry(5.52, 2.76), new T.MeshBasicMaterial({ map: texture, toneMapped: false }))
  screen.position.copy(welcome.position)
  screen.visible = false
  welcome.parent!.add(screen)
  let mode: MumuKey | null = null
  let start = 0
  let volume = 50
  function activate(key: MumuKey) {
    mode = mode === key && key !== 'volume' ? null : key
    if (key === 'volume') volume = (volume + 10) % 110
    start = performance.now()
    screen.visible = mode !== null
    welcome.visible = !screen.visible
    return mode ? labels[mode] : 'hello world'
  }
  function paint(now: number, reduced: boolean) {
    if (!mode) return false
    const t = reduced ? 0 : Math.max(0, now - start) / 1000
    ctx.fillStyle = '#030509'
    ctx.fillRect(0, 0, 512, 256)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.font = 'bold 38px monospace'
    ctx.fillText(labels[mode], 256, 234)
    if (mode === 'chatgpt') {
      // 음성 모드의 구름과 파동은 기기 시연용으로만 그린다.
      ctx.save()
      ctx.beginPath()
      ctx.arc(256, 98, 82 + 5 * Math.sin(3 * t), 0, Math.PI * 2)
      ctx.clip()
      ctx.fillStyle = 'white'
      ctx.fillRect(156, 0, 200, 200)
      for (let i = 0; i < 3; i++) {
        const y = 65 + 31 * i
        const gradient = ctx.createLinearGradient(0, y - 22, 0, y + 70)
        gradient.addColorStop(0, ['#cdf5ff', '#62c4ff', '#3586ff'][i])
        gradient.addColorStop(1, ['#7bd8ff', '#288aff', '#1233ac'][i])
        ctx.fillStyle = gradient
        ctx.beginPath()
        for (let x = 150; x <= 362; x += 2) ctx.lineTo(x, y + 18 * Math.sin(x * 0.032 + t * (2 + i * 0.6)) + 10 * Math.cos(x * 0.06 - t * 2))
        ctx.lineTo(362, 200)
        ctx.lineTo(150, 200)
        ctx.fill()
      }
      ctx.restore()
    }
    if (mode === 'voice' || mode === 'chatgpt') {
      for (let i = -8; i <= 8; i++) {
        if (mode === 'chatgpt' && Math.abs(i) < 5) continue
        const h = 16 + Math.abs(Math.sin(t * 5 + i * 1.7) * Math.cos(t * 3 - i * 0.35)) * 98
        ctx.beginPath()
        ctx.roundRect(249 + i * 27, 98 - h / 2, 14, h, 7)
        ctx.fill()
      }
    } else {
      ctx.font = 'bold 128px system-ui'
      ctx.fillText(mode === 'volume' ? volume + '%' : symbols[mode], 256, 143)
    }
    texture.needsUpdate = true
    return !reduced && (mode === 'voice' || mode === 'chatgpt')
  }
  return { activate, paint, texture }
}
