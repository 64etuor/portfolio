import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'
import { GOOGLE_ANALYTICS_SCRIPT } from './google-analytics'

function loadTag(hostname: string, embedded = false) {
  const window = { top: {}, dataLayer: [] as IArguments[] }
  if (!embedded) window.top = window
  const appendChild = vi.fn()
  const document = { createElement: () => ({}), head: { appendChild } }
  runInNewContext(GOOGLE_ANALYTICS_SCRIPT, { window, location: { hostname }, document })
  return { appendChild, commands: window.dataLayer.map((args) => Array.from(args)) }
}

it.each(['yanghapark.com', 'www.yanghapark.com'])('initializes GA4 once on %s', (host) => {
  const { appendChild, commands } = loadTag(host)
  expect(appendChild).toHaveBeenCalledTimes(1)
  expect(appendChild).toHaveBeenCalledWith({ async: true, src: 'https://www.googletagmanager.com/gtag/js?id=G-4VV5PPR9KP' })
  expect(commands).toEqual([
    ['js', expect.anything()],
    ['config', 'G-4VV5PPR9KP'],
  ])
})

it.each([
  ['localhost', false],
  ['preview.vercel.app', false],
  ['yanghapark.com', true],
] as const)('skips GA4 on %s (embedded=%s)', (host, embedded) => {
  const { appendChild, commands } = loadTag(host, embedded)
  expect(appendChild).not.toHaveBeenCalled()
  expect(commands).toEqual([])
})
