import type { Mesh } from 'three'

// R3 출력 자세 → 조립 좌표(mm). 핀 위치를 유지한 채 USB 받침의 45° 아랫면을 수평으로 둔다.
export function placeOnTable(mesh: Mesh, file: string) {
  const g = mesh.geometry
  switch (file) {
    case '01_honeycomb_cup':
      g.translate(0, -5.56, -20.9)
      break
    case '02_reeded_sleeve':
      g.rotateX(Math.PI).translate(0, 0, 90)
      break
    case '03_usb_wedge': {
      g.rotateX(-Math.PI / 4)
      g.computeBoundingBox()
      const { min, max } = g.boundingBox!
      g.translate(0, -34.5 - min.y, 68 - max.z)
      break
    }
    default:
      throw new Error('Unknown organizer part: ' + file)
  }
  g.rotateX(-Math.PI / 2)
  mesh.rotation.x = Math.PI / 4
}
