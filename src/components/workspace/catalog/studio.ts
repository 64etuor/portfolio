import * as T from 'three'

// 검은 선반을 깎은 단면과 황동 눈금. Y=0은 제품이 닿는 면.
export function turntable() {
  const group = new T.Group()
  const bronze = new T.MeshStandardMaterial({ color: 0xc5b091, roughness: 0.31, metalness: 0.62 })
  const graphite = new T.MeshStandardMaterial({ color: 0x27292d, roughness: 0.51, metalness: 0.36 })
  const profile = [
    [0, -15],
    [97, -15],
    [100, -12],
    [100, -8],
    [98, -7],
    [98, -5],
    [100, -4],
    [100, -1],
    [99, 0],
    [0, 0],
  ]
  const body = new T.Mesh(
    new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      180,
    ),
    graphite,
  )
  body.receiveShadow = true
  group.add(body)
  for (const [radius, y, width] of [
    [98.4, -6, 0.64],
    [94, 0.01, 0.17],
    [89, 0.01, 0.11],
  ]) {
    const ring = new T.Mesh(new T.TorusGeometry(radius, width, 8, 192), bronze)
    ring.rotation.x = Math.PI / 2
    ring.position.y = y
    group.add(ring)
  }
  const marks = new T.InstancedMesh(new T.BoxGeometry(0.22, 0.1, 1), bronze, 180)
  const mark = new T.Object3D()
  for (let i = 0; i < 180; i++) {
    const a = (i * Math.PI) / 90
    mark.rotation.y = a
    mark.position.set(91.5 * Math.sin(a), 0, 91.5 * Math.cos(a))
    mark.scale.z = i % 15 === 0 ? 4 : i % 5 === 0 ? 2.5 : 1
    mark.updateMatrix()
    marks.setMatrixAt(i, mark.matrix)
  }
  group.add(marks)
  return group
}
