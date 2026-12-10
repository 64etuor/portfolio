// 판 · 키의 재질 — 헤어라인 스테인리스 강판과 그 위에 떠 있는 두꺼운 유리 키.
//
// 금속과 유리는 비치는 것의 대비로만 읽힌다. 그래서 환경(PMREM)은 어두운 스튜디오에 소프트박스 몇 장만 밝다:
// 앞 위의 큰 박스가 강판에 위→아래로 가라앉는 빛의 쓸림을, 가는 스트립들이 유리 모서리의 흰 줄을 만든다.
// 강판은 키의 그림자와 켜진 키의 빛 웅덩이를 셰이더에서 직접 그린다 — 그래야 유리가 그것을 굴절해 보여 준다.
import * as THREE from 'three'

/** 가운데가 원점인 둥근 사각형. */
export function roundedShape(w: number, h: number, r: number): THREE.Shape {
  const x = -w / 2
  const y = -h / 2
  const rr = Math.max(0.01, Math.min(r, w / 2, h / 2))
  const s = new THREE.Shape()
  s.moveTo(x + rr, y)
  s.lineTo(x + w - rr, y)
  s.absarc(x + w - rr, y + rr, rr, -Math.PI / 2, 0, false)
  s.lineTo(x + w, y + h - rr)
  s.absarc(x + w - rr, y + h - rr, rr, 0, Math.PI / 2, false)
  s.lineTo(x + rr, y + h)
  s.absarc(x + rr, y + h - rr, rr, Math.PI / 2, Math.PI, false)
  s.lineTo(x, y + rr)
  s.absarc(x + rr, y + rr, rr, Math.PI, Math.PI * 1.5, false)
  return s
}

/** 강판 · 유리가 비출 스튜디오(PMREM) — 어두운 방에 창 · 소프트박스 · 바닥 반사광만 밝다. */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene()
  scene.add(
    new THREE.Mesh(
      new THREE.BoxGeometry(100, 100, 100),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
        varying vec3 vP;
        void main(){
          float y = vP.y / 50.0;
          // 금속 · 유리는 비치는 것의 대비로 읽힌다 — 방은 어둡게 두고 밝은 건 소프트박스 몇 장뿐(제품 사진 스튜디오)
          vec3 c = mix(vec3(0.09, 0.09, 0.095), vec3(0.3, 0.3, 0.305), smoothstep(-0.7, 0.9, y));
          gl_FragColor = vec4(c, 1.0);
        }`,
      }),
    ),
  )
  const emit = (w: number, h: number, color: number, k: number, pos: [number, number, number]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }),
    )
    m.position.set(...pos)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  // 창(2 × 3 칸, 살은 칸 사이 틈) — 왼쪽 위 앞
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 3; j++) emit(9, 7.5, 0xfffaf2, 1.6, [-20 + (i - 0.5) * 10, 26 + (j - 1) * 8.4, 40])
  // 앞 위의 큰 소프트박스 — 강판 위쪽에서 아래로 가라앉는 빛의 쓸림(제품 사진의 그 그라데이션), 유리 윗모서리의 흰 줄
  emit(90, 26, 0xffffff, 1.25, [-8, 34, 40])
  emit(8, 60, 0xf4f6ff, 1.5, [46, 10, 22]) // 오른쪽 세로 스트립 — 유리 키 오른쪽 모서리의 긴 하이라이트
  emit(70, 8, 0xffffff, 2.2, [0, 46, 12]) // 천장 스트립 — 강판에 결 따라 번지는 가로 띠, 키 윗모서리
  emit(8, 50, 0xfff6ea, 0.9, [-46, 4, 18]) // 왼쪽 약한 스트립
  emit(60, 30, 0xf2ece4, 0.35, [0, -48, 10]) // 바닥 반사광
  emit(26, 30, 0xfff8ee, 2.2, [30, 10, -45]) // 뒤 벽의 해 조각
  const pmrem = new THREE.PMREMGenerator(renderer)
  const tex = pmrem.fromScene(scene, 0.035).texture
  pmrem.dispose()
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh
    mesh.geometry?.dispose()
    ;(mesh.material as THREE.Material | undefined)?.dispose()
  })
  return tex
}

/** 테마가 매 프레임 바꾸는 공유 값 — 모든 키 재질이 같은 객체를 쥔다. */
export const resinUniforms = {
  /** 유리 몸의 색(투과광에 곱해진다 — 흰색 = 맑은 유리) */
  uResin: { value: new THREE.Color('#ffffff') },
  /** 유리 윗면에 인쇄된 글자 · 아이콘 색 */
  uGlyph: { value: new THREE.Color('#1d1f23') },
  /** 낮(1) · 밤(0) — 밝은 방에선 같은 전구도 더 세게 켜야 빛으로 읽힌다 */
  uDay: { value: 1 },
}

/** 키 하나의 프레임 값(셰이더 유니폼). */
export interface KeyUniforms {
  uTone: { value: THREE.Color }
  uOn: { value: number }
  uHalf: { value: THREE.Vector2 }
}

export const GLASS_IOR = 1.5

/**
 * 키 — 두꺼운 맑은 유리(굴절 · 분산 · 감쇠색). 윗면(`legend`)에는 먹으로 인쇄된 아이콘 · 라벨이 있고, 그 자리는
 * 빛이 통과하지 않는다. 켜지면 유리 몸 전체가 제 색으로 물들고 속에서 빛이 번진다(참고: 호박색 유리 알약).
 */
export function createResinMaterial(u: KeyUniforms, legend: THREE.Texture | null): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.06,
    transmission: 1,
    thickness: 14,
    ior: GLASS_IOR,
    dispersion: 2.2,
    attenuationColor: new THREE.Color(0.9, 0.97, 0.95),
    attenuationDistance: 700,
    specularIntensity: 1,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.6,
    map: legend,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, resinUniforms, u)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform vec2 uHalf;`)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        // 윗면은 아주 살짝 볼록 — 반사가 면을 따라 휘어 흐른다(평평한 판유리가 아니라 연마한 덩어리로 읽힌다)
        if (objectNormal.z > 0.985) objectNormal = normalize(objectNormal + vec3(position.xy / uHalf, 0.0) * 0.12);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uResin, uGlyph, uTone; uniform float uOn, uDay;`)
      .replace(
        '#include <map_fragment>',
        `${legend ? 'float lgM = smoothstep(0.06, 0.62, texture2D(map, vMapUv).r);' : 'float lgM = 0.0;'}
         // 켜지면 유리 몸이 제 색으로 물든다 — 투과광에 곱해지는 색이라 맑은 채로 색이 든다
         vec3 glass = mix(uResin, mix(vec3(1.0, 0.96, 0.9), uTone, 0.22 + 0.6 * uDay), min(uOn, 1.0));
         // 켜지면 뒤에서 빛이 비치는 글자 — 밤의 밝은 글자도 먹색으로 가라앉아 빛 위에서 읽힌다
         diffuseColor.rgb = mix(glass, mix(uGlyph, vec3(0.09, 0.1, 0.12), min(uOn, 1.0)), lgM);`,
      )
      .replace(
        '#include <transmission_fragment>',
        THREE.ShaderChunk.transmission_fragment.replace(
          'material.transmission = transmission;',
          // 인쇄된 글자 자리는 빛이 지나지 않는다(먹)
          'material.transmission = transmission * (1.0 - lgM * 0.96);',
        ),
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float th = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          // 전구처럼: 가운데는 뜨거운 필라멘트의 따뜻한 흰빛, 빛이 길게 지나는 가장자리로 갈수록 호박색으로 식는다
          // 낮엔 밝기를 더 올려도 흰색으로 날아갈 뿐 — 대신 속빛을 호박색으로 짙게 해 빛의 색으로 읽히게
          vec3 core = mix(vec3(1.0, 0.88, 0.66), uTone, 0.9 * uDay);
          vec3 hot = mix(core, uTone, smoothstep(0.15, 0.85, th));
          totalEmissiveRadiance += hot * uOn * (0.3 + 0.85 * pow(th, 1.5)) * (1.0 + 0.5 * uDay) * (1.0 - lgM);
        }`,
      )
  }
  material.customProgramCacheKey = () => (legend ? 'home-glass-top' : 'home-glass-side')
  return material
}

let brushed: { normal: THREE.DataTexture; rough: THREE.DataTexture } | null = null
/** 헤어라인 결 한 장이 덮는 px */
const BRUSH_PX = 512

/** 헤어라인(가로로 민) 스테인리스 결 — 노멀 + 거칠기. 결은 가로로 길고 세로로 잘다. */
function brushedTextures() {
  if (brushed) return brushed
  const W = 512
  const H = 512
  const h = new Float32Array(W * H)
  const hash = (x: number) => {
    const s = Math.sin(x * 127.1 + 17.3) * 43758.5453
    return s - Math.floor(s)
  }
  // 줄마다 값이 다르고(세로로 잘다), 가로로는 아주 느리게만 변한다 — 여러 굵기의 줄을 겹친다
  for (let y = 0; y < H; y++) {
    const a = hash(y) - 0.5
    const b = hash(Math.floor(y / 3) + 1000) - 0.5
    const c = hash(Math.floor(y / 11) + 5000) - 0.5
    for (let x = 0; x < W; x++) {
      const drift = Math.sin((x / W) * Math.PI * 2 * 3 + y * 0.37) * 0.15 + Math.sin((x / W) * Math.PI * 2 * 7 + y * 1.3) * 0.08
      h[y * W + x] = a * 0.5 + b * 0.32 + c * 0.18 + drift * a
    }
  }
  const nrm = new Uint8Array(W * H * 4)
  const rough = new Uint8Array(W * H * 4)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const at = (i: number, j: number) => h[((y + j + H) % H) * W + ((x + i + W) % W)]
      const dx = (at(1, 0) - at(-1, 0)) * 0.6
      const dy = (at(0, 1) - at(0, -1)) * 1.4
      const l = Math.hypot(dx, dy, 1)
      const o = (y * W + x) * 4
      nrm[o] = ((-dx / l) * 0.5 + 0.5) * 255
      nrm[o + 1] = ((-dy / l) * 0.5 + 0.5) * 255
      nrm[o + 2] = (1 / l) * 0.5 * 255 + 127.5
      nrm[o + 3] = 255
      const r = (0.78 + 0.22 * (h[y * W + x] + 0.5)) * 255
      rough[o] = rough[o + 1] = rough[o + 2] = Math.min(255, r)
      rough[o + 3] = 255
    }
  const make = (data: Uint8Array) => {
    const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(1 / BRUSH_PX, 1 / BRUSH_PX)
    t.magFilter = THREE.LinearFilter
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.colorSpace = THREE.NoColorSpace
    t.needsUpdate = true
    return t
  }
  brushed = { normal: make(nrm), rough: make(rough) }
  return brushed
}

export function disposeBrushed() {
  brushed?.normal.dispose()
  brushed?.rough.dispose()
  brushed = null
}

/** 강판 한 장이 받는 키 그림자 · 빛 웅덩이의 최대 개수 */
export const MAX_PANE_KEYS = 6

/**
 * 강판 셰이더가 직접 그리는 「떠 있는 유리 키의 흔적」 — 접지 그림자와, 켜진 키를 지나 강판에 고인 제 색 빛.
 * 투명 평면으로 덧그리면 유리(투과)가 그것을 굴절해 보여 주지 못한다(투과 패스는 불투명 물체만 본다).
 * 강판 자체에 그려야 유리 너머로 그림자와 호박색 웅덩이가 휘어 보인다.
 */
export interface SteelKeyUniforms {
  /** 판 좌표의 키 가운데 xy · 반폭 · 반높이 */
  uKeyRect: { value: THREE.Vector4[] }
  /** 모서리 반지름 · 뜬 높이(0..1+) · 켜짐 · 보임 */
  uKeyMeta: { value: THREE.Vector4[] }
  uKeyTone: { value: THREE.Color[] }
  uKeyCount: { value: number }
  uShadowK: { value: number }
}

export function createSteelKeyUniforms(): SteelKeyUniforms {
  return {
    uKeyRect: { value: Array.from({ length: MAX_PANE_KEYS }, () => new THREE.Vector4()) },
    uKeyMeta: { value: Array.from({ length: MAX_PANE_KEYS }, () => new THREE.Vector4()) },
    uKeyTone: { value: Array.from({ length: MAX_PANE_KEYS }, () => new THREE.Color()) },
    uKeyCount: { value: 0 },
    uShadowK: { value: 0.34 },
  }
}

/** 판 셰이더에 「떠 있는 키의 흔적」(그림자 · 켜진 키 빛 웅덩이)을 심는다 — 강판 · TV 케이스가 함께 쓴다. */
function injectKeyTraces(material: THREE.MeshPhysicalMaterial, ku: SteelKeyUniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, ku)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vLocal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLocal = position.xy;`)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        #define MAXK ${MAX_PANE_KEYS}
        varying vec2 vLocal;
        uniform vec4 uKeyRect[MAXK]; uniform vec4 uKeyMeta[MAXK]; uniform vec3 uKeyTone[MAXK];
        uniform int uKeyCount; uniform float uShadowK;
        float sdKey(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          float sh = 0.0; vec3 glow = vec3(0.0);
          for (int i = 0; i < MAXK; i++) {
            if (i >= uKeyCount) break;
            vec4 R = uKeyRect[i]; vec4 M = uKeyMeta[i];
            float lift = M.y;
            // 접지 그림자 — 빛은 화면 오른쪽 아래 앞에서 든다 → 판 좌표(대각선으로 돌려 놓인)로는 거의 +y(먼 쪽)
            vec2 off = vec2(-1.6, 9.2) * (0.5 + 0.7 * lift);
            float blur = 5.0 + 10.0 * lift;
            float ds = sdKey(vLocal - R.xy - off, R.zw - 2.0, M.x);
            float s1 = (1.0 - smoothstep(-blur, blur, ds)) * (1.0 - 0.55 * M.z) * 0.8;
            // 바로 밑 짙은 접촉 그늘
            float dc = sdKey(vLocal - R.xy - off * 0.35, R.zw - 5.0, M.x);
            float s2 = (1.0 - smoothstep(-4.0, 4.0, dc)) * 0.12 * (1.0 - M.z);
            sh = max(sh, (s1 + s2) * M.w);
            // 켜진 유리를 지난 빛: 키 밑에 고이고 둘레로 번지며, 가장자리는 굴절로 모여 더 밝다
            float d = sdKey(vLocal - R.xy - off * 0.5, R.zw, M.x);
            float pool = (1.0 - smoothstep(-24.0, 2.0, d)) * 0.22 + exp(-max(d, 0.0) / 34.0) * 0.5 + exp(-abs(d + 3.0) / 5.0) * 0.7;
            glow += uKeyTone[i] * pool * M.z * M.w;
          }
          outgoingLight = outgoingLight * (1.0 - clamp(sh, 0.0, 1.0) * uShadowK) + glow * 0.55;
        }
        #include <opaque_fragment>`,
      )
  }
}

/** 판 — 헤어라인 스테인리스 앞면과 거울처럼 연마한 모따기 옆면. */
export function createPaneMaterials(ku: SteelKeyUniforms): [THREE.MeshPhysicalMaterial, THREE.MeshPhysicalMaterial] {
  const b = brushedTextures()
  const face = new THREE.MeshPhysicalMaterial({
    color: 0xd4d7db,
    metalness: 1,
    roughness: 0.3,
    roughnessMap: b.rough,
    normalMap: b.normal,
    normalScale: new THREE.Vector2(0.08, 0.08),
    // 결 방향으로 늘어진 반사(헤어라인). 세게 주면 IBL 이 하얗게 날아가 조금만
    anisotropy: 0.3,
    anisotropyRotation: 0,
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.15,
  })
  injectKeyTraces(face, ku)
  face.customProgramCacheKey = () => 'home-steel-face'
  const edge = new THREE.MeshPhysicalMaterial({
    color: 0xe2e4e7,
    metalness: 1,
    roughness: 0.08,
    envMapIntensity: 1.5,
  })
  return [face, edge]
}

/**
 * TV 케이스 — 옛 데스크톱 컴퓨터의 플래티넘 사출 플라스틱(라이트) · 검은 TV 모델 같은 무광 흑색(다크).
 * 금속이 아니라 확산이 주인공: 거칠기 높고, 얇은 클리어코트가 모서리에만 부드러운 광을 남긴다.
 */
export function createCaseMaterials(ku: SteelKeyUniforms): [THREE.MeshPhysicalMaterial, THREE.MeshPhysicalMaterial] {
  const face = new THREE.MeshPhysicalMaterial({
    color: 0xddd6c6,
    metalness: 0,
    roughness: 0.62,
    clearcoat: 0.18,
    clearcoatRoughness: 0.45,
    sheen: 0.25,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 0.9,
  })
  injectKeyTraces(face, ku)
  face.customProgramCacheKey = () => 'home-case-face'
  const edge = new THREE.MeshPhysicalMaterial({
    color: 0xe4ddce,
    metalness: 0,
    roughness: 0.55,
    clearcoat: 0.2,
    clearcoatRoughness: 0.4,
    envMapIntensity: 0.9,
  })
  return [face, edge]
}

/** TV 단추의 공유 색(테마가 매 프레임 바꾼다). */
export const plasticUniforms = {
  uKeyBody: { value: new THREE.Color('#e6e0d2') },
  uKeyGlyph: { value: new THREE.Color('#4a463e') },
}

/**
 * TV 단추 — 케이스와 같은 플라스틱, 윗면에 인쇄된 아이콘. 켜지면(호버 · 포커스) 아이콘이 제 색으로 빛난다
 * (속에 LED 를 넣은 단추처럼). 쓸 수 없는 단추는 인쇄를 흐리게 찍는다(drawLegend 의 disabled).
 */
export function createPlasticKeyMaterial(u: KeyUniforms, legend: THREE.Texture | null): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.48,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    envMapIntensity: 1,
    map: legend,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, plasticUniforms, u)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uKeyBody, uKeyGlyph, uTone; uniform float uOn;`)
      .replace(
        '#include <map_fragment>',
        `${legend ? 'float lgM = clamp(texture2D(map, vMapUv).r * 1.6, 0.0, 1.0);' : 'float lgM = 0.0;'}
         diffuseColor.rgb = mix(uKeyBody, mix(uKeyGlyph, uTone, uOn), lgM);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += uTone * uOn * lgM * 1.4;`,
      )
  }
  material.customProgramCacheKey = () => (legend ? 'home-plastic-top' : 'home-plastic-side')
  return material
}
