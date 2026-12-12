import * as THREE from 'three'

/**
 * 머그 위로 오르는 김 — 카메라를 향해 도는 판 한 장에 셰이더로 그린다.
 * 아래는 가늘게 시작해 위로 갈수록 퍼지며 흩어지고, 잔물결 같은 결(fbm)이 천천히 올라간다.
 * 그림자는 드리우지 않고 깊이도 쓰지 않는다(뒤의 물건을 가리지 않게).
 */
export interface Steam {
  mesh: THREE.Mesh
  /** 시간을 흘리고 카메라 쪽으로 돌린다 */
  step(dt: number, camera: THREE.Camera): void
  /** 0 낮 · 1 밤 — 밤엔 조금 옅고 따뜻하게 */
  setNight(k: number): void
  /** 김의 시각(초) — 첫 화면(미리 찍은 김 영상)이 보여 주던 그 순간에서 이어 오르게 맞춘다 */
  time: number
  dispose(): void
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const FRAG = /* glsl */ `
varying vec2 vUv;
uniform float uT;
uniform float uA;
uniform vec3 uC;
uniform vec3 uR;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}
void main() {
  float y = vUv.y;
  // 오를수록 옆으로 흔들리며 휜다
  float warp = fbm(vec2(vUv.x * 2.0, y * 2.6 - uT * 0.32)) - 0.5;
  float x = vUv.x - 0.5 + warp * 0.7 * y + sin(y * 4.5 - uT * 0.9) * 0.09 * y;
  float width = mix(0.1, 0.3, y);
  float column = exp(-(x * x) / (width * width));
  // 가닥 — 위로 흘러가는 결
  float wisps = fbm(vec2(vUv.x * 5.0 + warp * 2.0, y * 4.2 - uT * 0.55));
  // 수면 가까이는 결이 덜 끊겨 이어 오르고, 위로 갈수록 가닥으로 흩어진다
  float d = column * mix(0.55 + 0.45 * wisps, smoothstep(0.3, 0.75, wisps), smoothstep(0.0, 0.35, y));
  // 김은 수면 바로 위에서 생겨 위에서 사라진다
  d *= smoothstep(0.0, 0.06, y) * mix(0.45, 1.0, smoothstep(0.0, 0.25, y)) * (1.0 - smoothstep(0.38, 1.0, y));
  // 옅은 가장자리는 살짝 회색 — 밝은 벽 앞에서도 결이 읽힌다
  vec3 c = mix(uR, uC, smoothstep(0.15, 0.6, d));
  gl_FragColor = vec4(c, clamp(d * uA, 0.0, 1.0));
  #include <colorspace_fragment>
}
`

/** at = 수면 가운데(세계 좌표) */
export function buildSteam(at: THREE.Vector3, w = 14, h = 30): Steam {
  const geo = new THREE.PlaneGeometry(w, h)
  geo.translate(0, h / 2, 0)
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { uT: { value: 0 }, uA: { value: 0.85 }, uC: { value: new THREE.Color('#fbf8f2') }, uR: { value: new THREE.Color('#b9b1a5') } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.copy(at)
  mesh.renderOrder = 2
  mesh.raycast = () => {}
  const day = new THREE.Color('#f6f1e8')
  const night = new THREE.Color('#d9c9b0')
  return {
    mesh,
    step(dt, camera) {
      mat.uniforms.uT.value += dt
      mesh.rotation.y = Math.atan2(camera.position.x - mesh.position.x, camera.position.z - mesh.position.z)
    },
    get time() {
      return mat.uniforms.uT.value as number
    },
    set time(t: number) {
      mat.uniforms.uT.value = t
    },
    setNight(k) {
      mat.uniforms.uA.value = THREE.MathUtils.lerp(0.85, 0.5, k)
      ;(mat.uniforms.uC.value as THREE.Color).copy(day).lerp(night, k)
    },
    dispose() {
      geo.dispose()
      mat.dispose()
    },
  }
}
