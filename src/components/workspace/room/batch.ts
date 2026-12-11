// 움직이지 않는 물건 합치기 — 같은 재질 · 같은 그림자 설정의 고정 메시들을 한 메시(한 번의 그리기)로 굽는다.
// 내장 GPU 는 그리기 호출 수에 묶인다: 방 하나가 300 번 넘게 그리던 것을 재질 수 근처까지 줄인다.
//
// 보이는 것은 그대로다 — 재질 객체를 그대로 물려받으니(사진이 오면 재질의 map 을 갈아 끼우는 것도 그대로 먹는다)
// 셰이더가 같고, 불투명 물체는 재질 번호 순으로 그리니 차례도 같다. 정점은 세계 자리로 미리 옮겨 둔다(법선은 법선 행렬로).
// 반투명(뒤에서 앞으로 정렬해 섞는 것) · 뒤집힌 변환(감김 방향이 바뀐다) · 여러 재질 · 인스턴스는 건드리지 않는다.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * root 아래의 고정 메시를 재질별로 합친다.
 * - keep: 이것들과 그 아래 전부는 손대지 않는다(움직이거나 · 숨겨지거나 · 따로 불리는 것).
 * - lists: 물건을 따로 쥐고 있는 목록(누를 것 · 함께 숨길 것) — 같은 목록에 든 것끼리만 합치고,
 *   합쳐진 것들 대신 합친 메시를 그 목록에 넣는다(목록의 뜻이 그대로 남는다).
 */
export function batchStatic(root: THREE.Object3D, keep: Iterable<THREE.Object3D>, lists: THREE.Object3D[][]) {
  root.updateMatrixWorld(true)
  const kept = new Set<THREE.Object3D>()
  for (const k of keep) k.traverse((o) => kept.add(o))
  const listSets = lists.map((l) => new Set(l))
  const rootInv = root.matrixWorld.clone().invert()

  /** 이 메시(또는 그 조상)가 든 목록 번호들 */
  const memberOf = (m: THREE.Object3D) => {
    const at: number[] = []
    listSets.forEach((s, i) => {
      for (let o: THREE.Object3D | null = m; o && o !== root; o = o.parent) if (s.has(o)) return void at.push(i)
    })
    return at
  }
  const shown = (m: THREE.Object3D) => {
    for (let o: THREE.Object3D | null = m; o; o = o.parent) if (!o.visible) return false
    return true
  }
  const attrSig = (g: THREE.BufferGeometry) =>
    Object.keys(g.attributes)
      .sort()
      .map((n) => {
        const a = g.attributes[n] as THREE.BufferAttribute
        return `${n}:${a.itemSize}:${a.normalized}:${a.array.constructor.name}`
      })
      .join(',')
  const ok = (m: THREE.Mesh) => {
    const g = m.geometry
    const mat = m.material
    if (kept.has(m) || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || Array.isArray(mat)) return false
    if (mat.transparent || !shown(m) || m.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return false
    if (Object.keys(g.morphAttributes).length || g.drawRange.start !== 0 || g.drawRange.count !== Infinity) return false
    if (Object.values(g.attributes).some((a) => (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute)) return false
    // 뒤집힌 변환(음의 배율)은 삼각형 감김이 바뀐다 — 굽지 않는다
    return m.matrixWorld.determinant() > 0
  }

  const buckets = new Map<string, { meshes: THREE.Mesh[]; lists: number[] }>()
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !ok(m)) return
    const mat = m.material as THREE.Material
    const at = memberOf(m)
    const key = [
      mat.uuid,
      m.castShadow,
      m.receiveShadow,
      m.renderOrder,
      m.frustumCulled,
      m.layers.mask,
      m.userData.zone,
      m.userData.action,
      at.join('|'),
      attrSig(m.geometry),
    ].join('/')
    const b = buckets.get(key) ?? { meshes: [], lists: at }
    b.meshes.push(m)
    buckets.set(key, b)
  })

  const merged = new Set<THREE.Mesh>()
  const oldGeos = new Set<THREE.BufferGeometry>()
  const rel = new THREE.Matrix4()
  for (const { meshes, lists: at } of buckets.values()) {
    if (meshes.length < 2) continue
    const parts = meshes.map((m) => {
      const g = m.geometry.clone()
      // 색인이 없는 꼴은 0..n 색인을 붙인다(합치기는 모두 색인이 있거나 모두 없어야 한다)
      if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()])
      g.clearGroups()
      return g.applyMatrix4(rel.multiplyMatrices(rootInv, m.matrixWorld))
    })
    const geo = mergeGeometries(parts)
    parts.forEach((g) => g.dispose())
    if (!geo) continue
    const first = meshes[0]
    const out = new THREE.Mesh(geo, first.material)
    out.name = `batch:${(first.material as THREE.Material).name || (first.material as THREE.Material).type}`
    out.castShadow = first.castShadow
    out.receiveShadow = first.receiveShadow
    out.renderOrder = first.renderOrder
    out.frustumCulled = first.frustumCulled
    out.layers.mask = first.layers.mask
    if (first.userData.zone) out.userData.zone = first.userData.zone
    if (first.userData.action) out.userData.action = first.userData.action
    root.add(out)
    for (const m of meshes) {
      merged.add(m)
      oldGeos.add(m.geometry)
    }
    for (const i of at) {
      const l = lists[i]
      for (let j = l.length - 1; j >= 0; j--) if (merged.has(l[j] as THREE.Mesh)) l.splice(j, 1)
      l.push(out)
    }
  }

  // 원본을 뗀다 — 합쳐지지 않은 자식(있다면)은 세계 자리를 지킨 채 부모 쪽으로 옮긴다
  for (const m of merged) {
    for (const c of [...m.children]) if (!merged.has(c as THREE.Mesh)) m.parent?.attach(c)
    m.removeFromParent()
  }
  // 남은 메시가 더는 쓰지 않는 원본 꼴은 버린다(여럿이 함께 쓰던 꼴은 남은 쪽이 있으면 둔다)
  const inUse = new Set<THREE.BufferGeometry>()
  root.traverse((o) => (o as THREE.Mesh).isMesh && inUse.add((o as THREE.Mesh).geometry))
  for (const g of oldGeos) if (!inUse.has(g)) g.dispose()
}
