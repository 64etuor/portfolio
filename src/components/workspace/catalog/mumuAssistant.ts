import { displayTexture } from './mumuDisplays'
import * as T from 'three'

export const assistants = {
  ChatGPT: { cap: '#10a37f', accent: '#52e7b8', wave: ['#13bd98', '#61fce4', '#efffff', '#65fbd3', '#10a37f'] },
  Gemini: { cap: '#f5f6ff', accent: '#88acff', wave: ['#4285f4', '#5eafff', '#fbfaff', '#ae7cff', '#ff78a3'] },
  Claude: { cap: '#ce5831', accent: '#ff9267', wave: ['#e15231', '#ff9854', '#fff0d1', '#ffb278', '#df6444'] },
} as const
export type Assistant = keyof typeof assistants

// 키캡 인쇄와 파형이 한 팔레트를 쓴다. 서비스 연결 없이 기기에서만 표시한다.
export function createAssistantKey(cat: boolean) {
  const cap = new T.MeshStandardMaterial({ roughness: 0.34 })
  const { ctx, texture, material } = displayTexture(192, 192)
  material.transparent = true
  material.depthWrite = false
  function paint(name: Assistant, art: HTMLImageElement | null) {
    cap.color.set(cat && name === 'ChatGPT' ? '#fff8ea' : assistants[name].cap)
    ctx.clearRect(0, 0, 192, 192)
    ctx.save()
    if (name === 'ChatGPT' && art) {
      ctx.drawImage(art, 57, 548, 142, 142, 0, 0, 192, 192)
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = cat ? '#242329' : '#fff'
      ctx.fillRect(0, 0, 192, 192)
    } else if (name === 'Gemini') {
      const gradient = ctx.createLinearGradient(132, 0, 55, 192)
      gradient.addColorStop(0, '#ff617c')
      gradient.addColorStop(0.38, '#9361ed')
      gradient.addColorStop(0.7, '#286cf7')
      gradient.addColorStop(1, '#42caff')
      ctx.fillStyle = gradient
      ctx.fill(new Path2D('M96 5 Q108 84 187 96 Q108 108 96 187 Q84 108 5 96 Q84 84 96 5Z'))
    } else if (name === 'Claude') {
      ctx.translate(96, 96)
      ctx.fillStyle = '#fff6e6'
      for (let i = 0; i < 14; i++) {
        ctx.rotate(Math.PI / 7)
        const radius = 85 - ((11 * i) % 22)
        ctx.beginPath()
        ctx.roundRect(-7, -radius, 14, radius + 9, 5)
        ctx.fill()
      }
    }
    ctx.restore()
    texture.needsUpdate = true
  }
  return { cap, material, paint, texture }
}
