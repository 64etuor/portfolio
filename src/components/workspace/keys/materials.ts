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

/** 강판 · 유리가 비출 스튜디오(PMREM) — 어두운 방에 창 · 소프트박스 · 바닥 반사광만 밝다.
 *  shared — 받은 생성기는 쓰기만 하고 버리지 않는다(버리기는 넘겨준 쪽이) */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer, shared?: THREE.PMREMGenerator): THREE.Texture {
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
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }))
    m.position.set(...pos)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  // 창(2 × 3 칸, 살은 칸 사이 틈) — 왼쪽 위 앞
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) emit(9, 7.5, 0xfffaf2, 1.6, [-20 + (i - 0.5) * 10, 26 + (j - 1) * 8.4, 40])
  // 앞 위의 큰 소프트박스 — 강판 위쪽에서 아래로 가라앉는 빛의 쓸림(제품 사진의 그 그라데이션), 유리 윗모서리의 흰 줄
  emit(90, 26, 0xffffff, 1.25, [-8, 34, 40])
  emit(8, 60, 0xf4f6ff, 1.5, [46, 10, 22]) // 오른쪽 세로 스트립 — 유리 키 오른쪽 모서리의 긴 하이라이트
  emit(70, 8, 0xffffff, 2.2, [0, 46, 12]) // 천장 스트립 — 강판에 결 따라 번지는 가로 띠, 키 윗모서리
  emit(8, 50, 0xfff6ea, 0.9, [-46, 4, 18]) // 왼쪽 약한 스트립
  emit(60, 30, 0xf2ece4, 0.35, [0, -48, 10]) // 바닥 반사광
  emit(26, 30, 0xfff8ee, 2.2, [30, 10, -45]) // 뒤 벽의 해 조각
  const pmrem = shared ?? new THREE.PMREMGenerator(renderer)
  const tex = pmrem.fromScene(scene, 0.035).texture
  if (!shared) pmrem.dispose()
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

const GLASS_IOR = 1.5

/**
 * 키 — 두꺼운 맑은 유리(굴절 · 분산 · 감쇠색). 윗면(`legend`)에는 먹으로 인쇄된 아이콘 · 라벨이 있고, 그 자리는
 * 빛이 통과하지 않는다. 켜지면 유리 몸 전체가 제 색으로 물들고 속에서 빛이 번진다(참고: 호박색 유리 알약).
 */
export function createResinMaterial(u: KeyUniforms, legend: THREE.Texture | null): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    // 젖빛 유리 — 흰 몸이 뒤의 방을 뿌옇게 비쳐 보이고, 겉엔 매끈한 유약(클리어코트)이 한 겹
    roughness: 0.32,
    transmission: 0.82,
    thickness: 18,
    ior: GLASS_IOR,
    attenuationColor: new THREE.Color(0.97, 0.97, 0.96),
    attenuationDistance: 120,
    sheen: 0.35,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(1, 0.98, 0.95),
    specularIntensity: 0.6,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.4,
    map: legend,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, resinUniforms, u)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nuniform vec2 uHalf;`).replace(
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
         diffuseColor.rgb *= mix(glass, mix(uGlyph, vec3(0.09, 0.1, 0.12), min(uOn, 1.0)), lgM);`,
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
