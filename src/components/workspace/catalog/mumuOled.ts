import { assistants, type Assistant } from './mumuAssistant'
import { appIcon, isApp, openingMessage } from './mumuApps'
import * as T from 'three'
import { actions, pages, type DeckAction } from './mumuKeys'
import { accents, createKeyDisplays, displayTexture } from './mumuDisplays'
import type { mumuExterior } from './mumuExterior'

type Context = CanvasRenderingContext2D
function text(ctx: Context, label: string, x: number, y: number, size: number, color = '#f6fbff', align: CanvasTextAlign = 'left') {
  ctx.font = 'bold ' + size + 'px monospace'
  ctx.textAlign = align
  ctx.fillStyle = color
  ctx.fillText(label, x, y)
}
function bar(ctx: Context, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, Math.min(w, h) / 2)
  ctx.fill()
}

// 시연용 부하 곡선. 실제 기기 정보와 마이크는 읽지 않는다.
function telemetry(ctx: Context, t: number) {
  const values = {
    CPU: Math.round(36 + 13 * Math.sin(t * 1.5) + 8 * Math.cos(t * 3.7)),
    RAM: Math.round(54 + 3 * Math.sin(t * 0.7)),
    DISK: 68,
    GPU: Math.round(42 + 18 * Math.cos(t * 1.9)) + '%',
  }
  text(ctx, new Date().toTimeString().slice(0, 8), 16, 39, 40, '#c9ebff')
  text(ctx, 'GPU ' + values.GPU, 494, 39, 36, accents[3], 'right')
  for (const [i, key] of (['CPU', 'RAM', 'DISK'] as const).entries()) {
    const y = 96 + i * 67
    const value = values[key]
    text(ctx, key, 16, y, 42, accents[i])
    for (let b = 0; b < 15; b++) bar(ctx, 134 + b * 16, y - 34, 11, 34, b < Math.round(value * 0.15) ? accents[i] : '#243143')
    text(ctx, value + '%', 494, y, 45, 'white', 'right')
  }
}

function speech(ctx: Context, t: number, stt: boolean, assistant: Assistant) {
  if (stt) {
    for (let i = 0; i < 43; i++) {
      const phase = t * 13 - i * 0.44
      const h = 8 + 114 * Math.abs(Math.sin(phase * 0.26) * Math.cos(phase * 0.87) * Math.sin((i * Math.PI) / 42))
      bar(ctx, 16 + i * 11.3, 127 - h / 2, 7, h, i < 36 ? '#6affe1' : '#2f8079')
    }
    const phrase = 'Turn speech into text'
    text(ctx, phrase.slice(0, Math.floor(t * 8) % 29) + '▏', 14, 237, 35)
    return
  }
  const g = ctx.createLinearGradient(0, 0, 512, 0)
  assistants[assistant].wave.forEach((c, i) => g.addColorStop(i / 4, c))
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = g
  for (let layer = 0; layer < 15; layer++) {
    ctx.beginPath()
    for (let x = 0; x <= 512; x += 3) {
      const u = x / 512,
        phase = layer * 0.18
      const env = Math.sin(Math.PI * u) ** 1.35 * (0.78 + 0.22 * Math.sin(t * 4 + phase))
      const wave = 64 * Math.sin(10 * u - t * 3 + phase) + 29 * Math.sin(19 * u + t * 4 - phase) + 14 * Math.cos(26 * u - 2 * t)
      ctx.lineTo(x, 143 + env * wave)
    }
    ctx.globalAlpha = layer % 7 === 0 ? 0.85 : 0.19
    ctx.lineWidth = layer % 7 === 0 ? 5 : 2
    ctx.stroke()
  }
  ctx.restore()
}

const messages = { TALK: 'Hello, Mumu!', NOTES: 'New idea...', POLISH: 'Idea → Plan', COPIED: 'Copied', SENT: 'Sent' }
function writing(ctx: Context, t: number, key: keyof typeof messages) {
  const message = messages[key]
  const count = Math.floor(t * 10)
  if (key === 'SENT') {
    const k = 1 - (1 - Math.min(t, 1)) ** 3
    text(ctx, '➤', 28 + 365 * k, 212 - 90 * k * k, 86, accents[5])
    bar(ctx, 20, 222, 400 * k + 1, 5, accents[5])
  }
  if (key === 'COPIED') {
    ctx.strokeStyle = accents[4]
    ctx.lineWidth = 6
    ctx.strokeRect(42, 88, 86, 88)
    ctx.strokeRect(68, 113, 86, 88)
  }
  const x = key === 'COPIED' ? 190 : 22
  text(ctx, message.slice(0, count), x, 164, 57)
  if (count <= message.length || t % 1 < 0.5) bar(ctx, x + Math.min(count, message.length) * 34.3, 117, 5, 56, '#8ff6ff')
  if (key === 'NOTES' || key === 'POLISH')
    for (let i = 0; i < 3; i++) bar(ctx, 20, 187 + i * 20, 1 + Math.min(1, Math.max(0, t - i * 0.23)) * [390, 305, 198][i], 6, accents[i + 2])
}

export function createOled(model: ReturnType<typeof mumuExterior>, ko: boolean) {
  const { ctx, texture, material } = displayTexture(512, 256)
  const screen = new T.Mesh(new T.PlaneGeometry(5.52, model.cat ? 4.12 : 2.76), material)
  screen.position.set(0, model.mid, 0.012)
  model.panel.add(screen)
  const faces = createKeyDisplays(model.displays, model.texture)
  const previous = document.createElement('canvas')
  previous.width = 512
  previous.height = 256
  let pageChangedAt = -Infinity
  let pageIndex = 0,
    mode: DeckAction | null = null
  let start = performance.now(),
    direction = 1,
    transition = false
  let volume = 50,
    track = 0,
    playing = false,
    muted = false
  function change(dir: number) {
    previous.getContext('2d')!.drawImage(ctx.canvas, 0, 0)
    direction = Math.sign(dir)
    transition = true
    start = performance.now()
  }
  function turn(dir: number) {
    change(dir)
    pageChangedAt = start
    pageIndex = T.MathUtils.euclideanModulo(pageIndex + dir, pages.length)
    mode = null
  }
  function activate(action: DeckAction) {
    change(1)
    const repeatable = isApp(action) || actions.MEDIA.some((k) => k === action) || action === 'VOLUME'
    mode = mode === action && !repeatable ? null : action
    switch (mode) {
      case 'PLAY':
        playing = !playing
        break
      case 'NEXT':
      case 'PREV':
        track = T.MathUtils.euclideanModulo(track + (mode === 'NEXT' ? 1 : -1), 3)
        playing = true
        break
      case 'UP':
      case 'DOWN':
        volume = T.MathUtils.clamp(volume + (mode === 'UP' ? 10 : -10), 0, 100)
        muted = false
        break
      case 'VOLUME':
        volume = (volume + 10) % 110
        muted = false
        break
      case 'MUTE':
        muted = !muted
        break
    }
  }
  function paint(now: number, reduced: boolean, assistant: Assistant) {
    const elapsed = Math.max(0, (now - start) / 1000)
    const t = reduced ? 4 : elapsed
    const page = pages[pageIndex]
    const progress = transition ? Math.min(1, t / 0.32) : 1
    const keysProgress = reduced ? 1 : T.MathUtils.clamp((now - pageChangedAt) / 320, 0, 1)
    faces.paint(page, mode, playing, muted, keysProgress)
    ctx.save()
    ctx.fillStyle = '#030710'
    ctx.fillRect(0, 0, 512, 256)
    if (progress < 1) {
      const offset = direction * 512 * (1 - progress) ** 3
      ctx.drawImage(previous, offset - direction * 512, 0)
      ctx.translate(offset, 0)
    } else transition = false
    if (isApp(mode) && elapsed >= 1.8) {
      mode = null
      faces.paint(page, null, playing, muted, 1)
    }
    const dashboard = mode === null && page !== 'MEDIA'
    const media = page === 'MEDIA' && mode !== 'LISTENING' && mode !== 'STT'
    const heading = media ? ['Midnight', 'Daylight', 'Drift'][track] : (mode ?? page)
    if (!dashboard && !isApp(mode)) {
      text(ctx, mode === 'LISTENING' ? assistant : heading, 16, 39, 40, mode === 'LISTENING' ? assistants[assistant].accent : '#c9ebff')
      text(ctx, mode === 'STT' || mode === 'LISTENING' ? 'DEMO' : '0' + (pageIndex + 1) + ' / 0' + pages.length, 496, 37, 30, mode === 'STT' ? '#75ffd5' : '#97bafc', 'right')
    }
    if (isApp(mode)) {
      ctx.save()
      text(ctx, openingMessage(mode, ko), 256, 192, ko ? 48 : 42, '#eff7ff', 'center')
      ctx.translate(256, 73)
      const scale = 1 + 0.15 * Math.sin(Math.min(1, t * 1.8) * Math.PI)
      ctx.scale(scale, scale)
      appIcon(ctx, mode)
      ctx.restore()
      bar(ctx, 56, 229, 400, 8, '#243143')
      bar(ctx, 56, 229, 1 + 399 * Math.min(t, 1), 8, '#75ebff')
    } else if (mode === 'STT' || mode === 'LISTENING' || mode === 'VOICE') speech(ctx, t, mode !== 'LISTENING', assistant)
    else if (mode === 'VOLUME' || media) {
      const level = muted ? 0 : volume
      for (let i = 0; i < 21; i++) {
        const h = playing && media && level ? 16 + 94 * Math.abs(Math.sin(7 * t + i * 0.52) * Math.cos(i * 0.27 + t)) : 12
        bar(ctx, 20 + i * 23, 170 - h, 16, h, accents[Math.floor(i / 4)])
      }
      text(ctx, muted ? 'MUTE' : media ? (playing ? 'PLAY' : 'PAUSE') : 'VOL', 18, 236, 40)
      bar(ctx, 166, 209, 197, 16, '#293448')
      if (level) bar(ctx, 166, 209, (197 * level) / 100, 16, '#78e6ff')
      text(ctx, level + '%', 498, 236, 42, 'white', 'right')
    } else if (mode && mode in messages) writing(ctx, t, mode as keyof typeof messages)
    else if (model.cat && page === 'APPS') {
      const blink = !reduced && t % 4 > 3.77
      ctx.fillStyle = '#fffdf8'
      ctx.fillRect(0, 0, 512, 256)
      ctx.fillStyle = ctx.strokeStyle = '#342e32'
      for (const x of [166, 346]) {
        ctx.beginPath()
        ctx.ellipse(x, 111, 28, blink ? 3 : 23, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.lineWidth = 12
      ctx.lineCap = ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(224, 148)
      ctx.lineTo(241, 160)
      ctx.lineTo(256, 148)
      ctx.lineTo(271, 160)
      ctx.lineTo(288, 148)
      ctx.stroke()
    } else telemetry(ctx, reduced ? 0 : now / 1000)
    ctx.restore()
    texture.needsUpdate = true
    if (isApp(mode)) return reduced ? 1800 : 33
    if (reduced) return dashboard ? 1000 - (Date.now() % 1000) : 0
    if (keysProgress < 1 || transition || mode === 'LISTENING' || mode === 'STT' || mode === 'VOICE' || (media && playing && !muted)) return 33
    if (mode && mode in messages) return t < 1.6 ? 40 : 500
    if (model.cat && dashboard && page === 'APPS') return Math.max(16, ((t % 4 < 3.77 ? 3.77 : 4) - (t % 4)) * 1000)
    return media || mode === 'VOLUME' ? 0 : 250
  }
  return {
    activate,
    turn,
    paint,
    get page() {
      return pages[pageIndex]
    },
    get display() {
      return mode ?? (model.cat && pageIndex === 0 ? 'CAT' : pages[pageIndex] === 'MEDIA' ? 'MEDIA' : 'DASHBOARD')
    },
    dispose() {
      texture.dispose()
      faces.dispose()
    },
  }
}
