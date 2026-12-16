import { actions } from './mumuKeys'
export type AppName = (typeof actions.APPS)[number]
const korean: Record<AppName, string> = { GitHub: '깃허브', Gmail: '지메일', Calendar: '캘린더', Notion: '노션', Figma: '피그마', YouTube: '유튜브' }
export function isApp(action: string | null): action is AppName {
  return actions.APPS.some((app) => app === action)
}
export function openingMessage(app: AppName, ko: boolean) {
  return ko ? korean[app] + ' 여는 중…' : 'Opening ' + app + '…'
}

// 원점이 키 중앙인 128px 화면. GitHub 경로는 public/icons.svg의 github-icon을 사용한다.
export function appIcon(ctx: CanvasRenderingContext2D, app: AppName) {
  function rect(x: number, y: number, w: number, h: number, r: number, color: string) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  function path(d: string, color: string) {
    ctx.fillStyle = color
    ctx.fill(new Path2D(d), 'evenodd')
  }
  ctx.save()
  switch (app) {
    case 'GitHub':
      ctx.scale(6.6, 6.6)
      ctx.translate(-9.5, -9.5)
      path(
        'M9.356 1.85C5.05 1.85 1.57 5.356 1.57 9.694a7.84 7.84 0 0 0 5.324 7.44c.387.079.528-.168.528-.376 0-.182-.013-.805-.013-1.454-2.165.467-2.616-.935-2.616-.935-.349-.91-.864-1.143-.864-1.143-.71-.48.051-.48.051-.48.787.051 1.2.805 1.2.805.695 1.194 1.817.857 2.268.649.064-.507.27-.857.49-1.052-1.728-.182-3.545-.857-3.545-3.87 0-.857.31-1.558.8-2.104-.078-.195-.349-1 .077-2.078 0 0 .657-.208 2.14.805a7.5 7.5 0 0 1 1.946-.26c.657 0 1.328.092 1.946.26 1.483-1.013 2.14-.805 2.14-.805.426 1.078.155 1.883.078 2.078.502.546.799 1.247.799 2.104 0 3.013-1.818 3.675-3.558 3.87.284.247.528.714.528 1.454 0 1.052-.012 1.896-.012 2.156 0 .208.142.455.528.377a7.84 7.84 0 0 0 5.324-7.441c.013-4.338-3.48-7.844-7.773-7.844',
        '#fff',
      )
      break
    case 'Gmail':
      path('M-54 -29L-32 -13V40H-54Z', '#4285f4')
      path('M54 -29L32 -13V40H54Z', '#34a853')
      path('M-54 -17V-35Q-52 -48 -39 -40L0 -10L39 -40Q52 -48 54 -35V-17L0 23Z', '#ff5347')
      path('M54 -17L32 0V-35L40 -41Q54 -48 54 -30Z', '#ffbc00')
      break
    case 'Calendar':
      rect(-48, -48, 96, 96, 10, '#4285f4')
      rect(-48, 31, 96, 17, 3, '#34a853')
      rect(31, -30, 17, 62, 0, '#fbbc04')
      rect(31, 31, 17, 17, 3, '#ea4335')
      rect(-32, -31, 64, 62, 1, 'white')
      ctx.fillStyle = '#175ad1'
      ctx.font = 'bold 49px Arial'
      ctx.fillText('31', 0, 3)
      break
    case 'Notion':
      rect(-47, -48, 94, 96, 9, 'white')
      ctx.strokeStyle = '#111'
      ctx.lineWidth = 5
      ctx.strokeRect(-38, -37, 76, 75)
      ctx.font = 'bold 80px Georgia,serif'
      ctx.fillStyle = '#111'
      ctx.fillText('N', 0, 5)
      break
    case 'Figma':
      rect(-36, -54, 43, 36, 18, '#ff5841')
      rect(-36, -18, 43, 36, 18, '#ad65ff')
      rect(-36, 18, 36, 36, 18, '#10d6a1')
      rect(0, -18, 36, 36, 18, '#29c6ff')
      rect(0, -54, 36, 36, 18, '#ff8d89')
      break
    case 'YouTube':
      rect(-56, -39, 112, 78, 21, '#ff1638')
      path('M-13 -22L23 0L-13 22Z', '#fff')
  }
  ctx.restore()
}
