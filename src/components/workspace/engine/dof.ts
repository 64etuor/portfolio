// 심도(얕은 초점) — 첫 화면의 머그 클로즈업에만 잠깐 쓴다. 머그에 초점이 맞고 방은 부드럽게 흐리다가,
// 카메라가 물러나는 동안 초점이 방으로 옮겨 가며 흐림이 닫힌다(rack focus). 다 닫히면 이 길을 더 타지 않고 평소대로 그린다.
//
// 장면을 한 장의 렌더 타깃에 그린 뒤(색 · 깊이), 깊이로 각 화소의 흐림 반지름을 셈해 둘레를 모아 캔버스에 옮긴다.
// 김(반투명 · 깊이를 쓰지 않는다)은 깊이로 흐림을 셀 수 없으니 장면에서 빼고, 흐린 그림 위에 깊이를 맞춰 따로 얹는다(선명하게).
//
// 셰이더를 새로 엮지 않는다: 타깃을 화면과 같은 출력(톤 매핑 · sRGB)으로 치게 해(isXRRenderTarget) 방의 재질이 화면에 그릴 때와
// 같은 프로그램을 그대로 쓴다 — 데우기에서 지은 것 외엔 옮기는 셰이더 · 김의 빛 없는 변형 둘뿐이고, 그것도 데우기에서 미리 짓는다.
import * as THREE from 'three'

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

// 둘레 모으기 — 황금각 나선 위 표본들(화소마다 나선을 조금씩 돌려 고리 무늬 대신 고운 결로). 표본은 「제 흐림이 여기까지 닿을 때만」
// 더하고, 닿지 않는 표본 자리는 가운데의 흐린 값으로 메운다(선명한 머그가 흐린 벽 위로 번지지 않고, 머그 둘레에 띠가 지지 않게).
// 표본 간격만큼 미리 줄인 단계(mip)를 읽어 표본이 성겨도 결이 끊겨 보이지 않는다. 초점 앞뒤 uBand(cm) 안은 선명하다 — 머그 전체가 또렷하게
const FRAG = /* glsl */ `
#include <packing>
varying vec2 vUv;
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uRes;
uniform float uNear;
uniform float uFar;
uniform float uFocus;
uniform float uR;
uniform float uBand;
uniform float uHide;
// 표본 수는 유니폼 — 상수로 두면 컴파일러가 고리를 다 펼쳐, 소프트웨어 GPU(폰 · 헤드리스)에서 이 셰이더 하나를 엮는 데 수 초가 걸린다
uniform int uN;
float dist(float d) {
  return -perspectiveDepthToViewZ(d, uNear, uFar);
}
float coc(float d) {
  float z = dist(d);
  return min(max(abs(z - uFocus) - uBand, 0.0) / z, 1.4) * uR;
}
void main() {
  float d = texture2D(tDepth, vUv).r;
  float c = coc(d);
  vec4 col = textureLod(tColor, vUv, 0.0);
  if (c > 0.6) {
    float n = float(uN);
    float lod = log2(max(1.0, c * 1.7 / sqrt(n)));
    vec4 mid = textureLod(tColor, vUv, lod);
    float spin = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec4 acc = mid;
    for (int i = 0; i < uN; i++) {
      float fi = float(i);
      float r = sqrt((fi + 0.5) / n) * c;
      float a = fi * 2.39996323 + spin;
      vec2 o = vec2(cos(a), sin(a)) * r / uRes;
      float w = clamp(coc(texture2D(tDepth, vUv + o).r) - r + 1.0, 0.0, 1.0);
      acc += mix(mid, textureLod(tColor, vUv + o, lod), w);
    }
    col = mix(col, acc / (n + 1.0), smoothstep(0.6, 2.0, c));
  }
  gl_FragColor = mix(col, vec4(0.0), uHide);
  gl_FragDepth = d;
}
`

export type Dof = ReturnType<typeof createDof>

export function createDof(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, steam: THREE.Mesh) {
  let rt: THREE.WebGLRenderTarget | null = null
  const size = new THREE.Vector2()
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      tColor: { value: null },
      tDepth: { value: null },
      uRes: { value: new THREE.Vector2() },
      uNear: { value: camera.near },
      uFar: { value: camera.far },
      uFocus: { value: 100 },
      uR: { value: 0 },
      uBand: { value: 0 },
      uN: { value: 32 },
      uHide: { value: 0 },
    },
    depthTest: true,
    depthWrite: true,
    depthFunc: THREE.AlwaysDepth,
    toneMapped: false,
  })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
  quad.frustumCulled = false

  function target() {
    renderer.getDrawingBufferSize(size)
    const w = Math.max(1, size.x)
    const h = Math.max(1, size.y)
    if (rt && rt.width === w && rt.height === h) return rt
    rt?.dispose()
    // 다중 샘플은 화소 수가 적을 때만(1.5M 이하 — 폰 · DPR 1). 레티나 데스크톱은 그 자체로 계단이 잘 안 보이고 메모리가 크다
    rt = new THREE.WebGLRenderTarget(w, h, {
      samples: w * h <= 1.5e6 ? 4 : 0,
      depthTexture: new THREE.DepthTexture(w, h),
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    })
    // 화면과 같은 출력(톤 매핑 · sRGB 값 그대로 담는 8비트)으로 친다 — 방의 재질이 화면용 셰이더를 그대로 쓴다
    // 값은 sRGB 로 이미 바뀐 그대로 8비트에 담고(RGBA8 — sRGB 텍스처로 두면 다중 샘플 풀기의 형식이 어긋난다) 옮길 때도 그대로 읽는다
    ;(rt as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true
    rt.texture.colorSpace = THREE.SRGBColorSpace
    rt.texture.internalFormat = 'RGBA8'
    return rt
  }

  return {
    /**
     * 심도를 걸어 한 장 그린다. radius = 무한히 먼 것의 흐림 반지름(화면 높이에 대한 비), focus = 초점 거리(cm).
     * hideScene = 장면은 비우고 김만(찍는 스크립트가 김 층을 따로 뽑을 때 — 깊이는 그대로라 머그 뒤로 숨는 김도 같다)
     */
    render(radius: number, focus: number, band: number, hideScene = false) {
      const t = target()
      const u = mat.uniforms
      u.tColor.value = t.texture
      u.tDepth.value = t.depthTexture
      u.uRes.value.set(t.width, t.height)
      u.uNear.value = camera.near
      u.uFar.value = camera.far
      u.uFocus.value = focus
      u.uBand.value = band
      // 화면 높이에 대한 비 → 장치 화소. 확대(zoom)를 건 만큼 같은 장면이 크게 보이니 흐림도 그만큼 크다(미리 찍은 사진의 cover 와 같다)
      u.uR.value = radius * t.height * camera.zoom
      u.uHide.value = hideScene ? 1 : 0
      const steamShown = steam.visible
      steam.visible = false
      renderer.setRenderTarget(t)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      steam.visible = steamShown
      renderer.render(quad, camera)
      if (steamShown) {
        const auto = renderer.autoClear
        renderer.autoClear = false
        renderer.render(steam, camera)
        renderer.autoClear = auto
      }
    },
    /** 옮기는 셰이더 · 김의 빛 없는 변형을 미리 짓기만 한다(그리지 않는다 — 느린 기기에서 화면 크기 한 장의 모으기는 수 초다) */
    compile() {
      return Promise.all([renderer.compileAsync(quad, camera), renderer.compileAsync(steam, camera)])
    },
    /** 다 쓰고 나면 타깃을 놓는다(큰 화면이면 수십 MB) — 다시 쓰면 새로 만든다 */
    release() {
      rt?.dispose()
      rt = null
    },
    dispose() {
      rt?.dispose()
      rt = null
      quad.geometry.dispose()
      mat.dispose()
    },
  }
}
