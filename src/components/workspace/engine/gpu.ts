// GPU 일 기다리기 · 투과 패스 셰이더 미리 짓기 — 부팅(createWorkspace)이 쓰는 렌더러 도우미
import * as THREE from 'three'

/** GPU 가 앞서 받은 일(셰이더 엮기 · 처음 그리는 상태 조합의 파이프라인 · 그리기)을 다 마칠 때까지 — 메인 스레드를 막지 않고 기다린다.
 *  안 기다리면 그 밀린 일이 다음 동기 호출(사진 올리기 등)에 몰려 화면이 보인 뒤에 수 초씩 멈춘다 */
export async function gpuIdle(renderer: THREE.WebGLRenderer, limitMs = 20000) {
  const gl = renderer.getContext()
  if (typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext)) return
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  if (!sync) return
  gl.flush()
  const t0 = performance.now()
  try {
    while (!gl.isContextLost() && gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t0 < limitMs) {
      await new Promise((r) => setTimeout(r, 20))
    }
  } finally {
    gl.deleteSync(sync)
  }
}
/** 투과(유리) 패스가 불투명한 것을 다시 그리는 셰이더 변형 — 렌더 타깃에 그리므로 톤 매핑 없음 · 선형 출력으로 열쇠가 다르다.
 *  같은 열쇠로 미리 지으려고 아무 렌더 타깃이나 걸고 짓는다(크기 · 형식은 열쇠에 들지 않는다) */
export function compileTransmission(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  // compile 은 재질만 본다 — 불투명한 것만 골라 짓는다(투명 · 투과 재질은 그 패스에 그려지지 않는다).
  // 원본을 옮기지 않으려고 원본을 원형으로 삼은 가벼운 대리 물체를 쓴다(재질 · 꼴 · 종류 판별 값은 원본 그대로 읽힌다)
  const probe = new THREE.Group()
  const proxies: THREE.Object3D[] = []
  // 양면 투과 재질은 그 패스에서 뒷면만 한 번 더 그린다(다중 샘플 렌더 투 텍스처가 없을 때) — 그 변형도
  const backSided = new Set<THREE.Material>()
  const msrtt = renderer.extensions.has('WEBGL_multisampled_render_to_texture')
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material
    if (!m) return
    const mats = Array.isArray(m) ? m : [m]
    let use = false
    for (const mat of mats) {
      const transmissive = ((mat as THREE.MeshPhysicalMaterial).transmission ?? 0) > 0
      if (!transmissive && !mat.transparent) use = true
      else if (transmissive && mat.side === THREE.DoubleSide && !msrtt) {
        backSided.add(mat)
        use = true
      }
    }
    if (!use) return
    const p = Object.create(o) as THREE.Object3D
    p.children = []
    proxies.push(p)
  })
  probe.children = proxies
  for (const mat of backSided) {
    mat.side = THREE.BackSide
    mat.needsUpdate = true
  }
  const prev = renderer.getRenderTarget()
  renderer.setRenderTarget(rt)
  // compileAsync 는 짓기(compile)를 곧바로 하고 기다리기만 비동기다 — 타깃 · 면은 바로 되돌려도 된다
  const p = renderer.compileAsync(probe, camera, scene)
  renderer.setRenderTarget(prev)
  for (const mat of backSided) {
    mat.side = THREE.DoubleSide
    mat.needsUpdate = true
  }
  return p.finally(() => rt.dispose())
}
