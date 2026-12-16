import { readFileSync } from 'node:fs'
import { Box3, Mesh } from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { expect, test } from 'vitest'
import { components, drawingRoot } from './product'
import { placeOnTable } from './placement'

test('실제 R3 조립체에서 USB 받침이 바닥에 닿고 속컵과 슬리브가 0.5 mm 안에 놓인다', () => {
  const bounds = components.slice(1).map(({ file }) => {
    const bytes = readFileSync('public' + drawingRoot + file + '.stl')
    const mesh = new Mesh(new STLLoader().parse(Uint8Array.from(bytes).buffer))
    placeOnTable(mesh, file)
    return new Box3().setFromObject(mesh, true)
  })
  const [cup, sleeve, wedge] = bounds
  expect(wedge.min.y).toBeCloseTo(9.716, 2)
  for (const box of [cup, sleeve]) {
    expect(box.min.y).toBeGreaterThanOrEqual(wedge.min.y)
    expect(box.min.y - wedge.min.y).toBeLessThan(0.5)
  }
})
