import { expect, test, vi } from 'vitest'
import { createSurface } from './surface'

const gpu = vi.hoisted(() => ({
  allocate: vi.fn(),
  release: vi.fn(),
  dispose: vi.fn(),
  environment: vi.fn(() => ({ dispose: vi.fn() })),
}))
vi.mock('three', () => ({
  PCFShadowMap: 1,
  WebGLRenderer: class {
    shadowMap = {}
    constructor() {
      gpu.allocate()
    }
    dispose = gpu.dispose
    forceContextLoss = gpu.release
  },
  PMREMGenerator: class {
    fromScene = gpu.environment
    dispose = vi.fn()
  },
}))
vi.mock('three/addons/environments/RoomEnvironment.js', () => ({
  RoomEnvironment: class {
    dispose = vi.fn()
  },
}))

test('카탈로그 중복 요청은 GPU 할당 전에 막고 이전 소유자의 중복 해제는 무시한다', () => {
  const canvas = {} as HTMLCanvasElement
  const first = createSurface(canvas)
  try {
    expect(() => createSurface(canvas)).toThrow('already active')
    expect(() => createSurface({} as HTMLCanvasElement)).toThrow('already active')
    expect(gpu.allocate).toHaveBeenCalledTimes(1)
  } finally {
    first.dispose()
  }
  const next = createSurface(canvas)
  try {
    first.dispose(true)
    expect(() => createSurface(canvas)).toThrow('already active')
    expect(gpu.release).not.toHaveBeenCalled()
  } finally {
    next.dispose(true)
  }
  expect(gpu.release).toHaveBeenCalledTimes(1)
})

test('환경 맵 준비에 실패하면 컨텍스트를 반납하고 다음 초기화는 허용한다', () => {
  vi.clearAllMocks()
  gpu.environment.mockImplementationOnce(() => {
    throw new Error('PMREM failed')
  })
  const canvas = {} as HTMLCanvasElement
  expect(() => createSurface(canvas)).toThrow('PMREM failed')
  expect(gpu.dispose).toHaveBeenCalledTimes(1)
  expect(gpu.release).toHaveBeenCalledTimes(1)
  createSurface(canvas).dispose(true)
  expect(gpu.release).toHaveBeenCalledTimes(2)
})
