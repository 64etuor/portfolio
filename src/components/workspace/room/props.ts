// 책상 오른쪽의 소품 — 김이 오르는 머그 · 화분(산세베리아).
import * as THREE from 'three'
import { buildSteam } from '../steam'
import { DESK_Y, MUG } from './constants'
import { blob, mesh, std, type Kit } from './kit'
import { COFFEE_LEVEL } from '@/lib/desk/opening'

export function buildProps(kit: Kit) {
  const { root, blobTex, onDesk } = kit
  // ── 머그 ─────────────────────────────────────────────────
  const mug = new THREE.Group()
  // 입구 · 안쪽 바닥의 꺾인 모서리는 아주 작게 둥글린다 — 돌림 꼴은 꼭짓점마다 양쪽 면의 법선을 섞으니, 꺾인 채 두면 그 섞인 법선이
  // 벽 전체에 번져 안쪽 벽이 면마다 톱니처럼 반짝인다(첫 화면이 이 머그를 가까이 찍는다). 벽 중간 점은 그 번짐을 입구 둘레에 가둔다
  const mugPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(3.6, 0),
    new THREE.Vector2(3.9, 0.4),
    new THREE.Vector2(3.99, 8),
    new THREE.Vector2(4, 8.94),
    new THREE.Vector2(3.97, 9),
    new THREE.Vector2(3.63, 9),
    new THREE.Vector2(3.6, 8.94),
    new THREE.Vector2(3.5875, 8),
    new THREE.Vector2(3.5, 1.06),
    new THREE.Vector2(3.44, 1),
    new THREE.Vector2(0, 1),
  ]
  const ceramic = std('#f1ece2', 0.28, 0, { clearcoat: 0.6, clearcoatRoughness: 0.15 })
  // 첫 화면이 이 머그를 가까이 찍는다 — 입구 · 커피 수면의 둘레가 각져 보이지 않게 잘게 나눈다(수면과 안쪽 벽의 각 수가 같아야 경계가 톱니처럼 엇갈리지 않는다)
  mug.add(mesh(new THREE.LatheGeometry(mugPts, 96), ceramic))
  // 반사는 옅게 — 실제 잔 속 수면은 머그 벽이 방을 가려 어둡다. 방 환경(고르게 밝다)을 그대로 비추면 비스듬히 볼 때(물러나는 첫 비행)
  // 프레넬로 반사가 커져 수면 전체가 우유처럼 희게 뜬다. 반사 세기(specularIntensity — 스치는 각의 반사 F90 도 함께 줄인다)와
  // 코트층을 낮춘다. 방 환경 반사는 따로 줄인다(engine/lighting.ts COFFEE_ENV) — 램프의 윤기만 작게 남는다
  const coffee = mesh(
    new THREE.CircleGeometry(3.5, 96),
    std('#2e1c10', 0.14, 0, { map: kit.blank.white, clearcoat: 0.3, clearcoatRoughness: 0.06, specularIntensity: 0.5 }),
    false,
    false,
  )
  kit.photo('/textures/coffee.webp', true, (map) => {
    const mat = coffee.material as THREE.MeshStandardMaterial
    mat.map = map
    mat.color.set(0xffffff)
  })
  const wall = coffeeWall(coffee.material as THREE.MeshStandardMaterial)
  coffee.userData.envUndo = wall.uEnvUndo
  coffee.rotation.x = -Math.PI / 2
  coffee.position.y = COFFEE_LEVEL.full
  mug.add(coffee)
  const handleM = mesh(new THREE.TorusGeometry(2.3, 0.55, 16, 40, Math.PI), ceramic)
  handleM.rotation.z = -Math.PI / 2
  handleM.position.set(4, 4.6, 0)
  mug.add(handleM)
  onDesk(mug, MUG.x, MUG.z, -0.6)
  const steam = buildSteam(new THREE.Vector3(MUG.x, DESK_Y + 7.7, MUG.z))
  root.add(steam.mesh)
  const mgBlob = blob(blobTex, 13, 13, 0.6)
  mgBlob.position.set(MUG.x, DESK_Y + 0.06, MUG.z)
  root.add(mgBlob)

  // ── 화분(산세베리아) ───────────────────────────────────────
  const plant = new THREE.Group()
  const potPts = [new THREE.Vector2(0, 0), new THREE.Vector2(5, 0), new THREE.Vector2(6.2, 11), new THREE.Vector2(5.8, 11), new THREE.Vector2(5.6, 10), new THREE.Vector2(0, 10)]
  plant.add(mesh(new THREE.LatheGeometry(potPts, 36), std('#c46f4a', 0.75)))
  const soil = mesh(new THREE.CircleGeometry(5.7, 24), std('#3a2a1e', 0.95), false, true)
  soil.rotation.x = -Math.PI / 2
  soil.position.y = 10.2
  plant.add(soil)
  const leafMat = std('#4f7a45', 0.55, 0, { side: THREE.DoubleSide })
  let seed = 3
  const pr = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 9; i++) {
    const hgt = 18 + ((i * 37) % 13)
    const s = new THREE.Shape()
    s.moveTo(-1.4, 0)
    s.quadraticCurveTo(-2.2, hgt * 0.5, 0, hgt)
    s.quadraticCurveTo(2.2, hgt * 0.5, 1.4, 0)
    s.lineTo(-1.4, 0)
    const leaf = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false, curveSegments: 10 }), leafMat)
    const a = (i / 9) * Math.PI * 2 + pr() * 0.3
    leaf.position.set(Math.cos(a) * 2.2, 10, Math.sin(a) * 2.2)
    leaf.rotation.set(Math.sin(a) * 0.18, -a, Math.cos(a) * 0.18)
    plant.add(leaf)
  }
  onDesk(plant, 86, 55, 0)
  const plBlob = blob(blobTex, 18, 18, 0.6)
  plBlob.position.set(86, DESK_Y + 0.06, 55)
  root.add(plBlob)

  // 커피 수면 · 머그 입구(세계 좌표) — 첫 화면(커피가 차오르는 클로즈업)이 같은 머그를 찍고, 그 자리에서 카메라가 물러난다
  mug.updateMatrixWorld(true)
  const rim = mug.localToWorld(new THREE.Vector3(0, 9, 0))
  // 안쪽 벽 — 입구 안쪽 반지름(mugPts 의 3.6, 8.94)과 그 높이를 세계 좌표로
  const axis = mug.localToWorld(new THREE.Vector3(0, 0, 0))
  wall.set(axis.x, axis.z, 3.6, mug.localToWorld(new THREE.Vector3(0, 8.94, 0)).y)
  return { steam, coffee, mug, rim }
}

/** 커피는 안쪽 벽 · 방 빛을 거의 다 흡수하는 짙은 거울이다 — 몸의 색(맵)은 거의 검고, 액체로 보이게 하는 것은 수면이 비추는 잔 안쪽 벽이다.
 *  보는 방향을 수면에서 되비춘 줄이 안쪽 벽(원기둥)에 닿으면 그 벽의 밝기를 프레넬만큼 더한다 — 먼 쪽 가장자리에 흰 벽이 비치고,
 *  비친 입구 테두리가 또렷한 호로 지나며, 그 너머(입구 밖으로 빠져나가는 줄)는 방 환경 반사(lighting.ts COFFEE_ENV)가 맡는다.
 *  벽의 밝기는 장면의 빛(반구광 · 주변광 · 방 환경)을 그 벽의 법선으로 받아 셈한다 — 낮 · 밤 · 날씨를 따로 맞추지 않아도 따라간다.
 *  물 높이에 가까운 벽일수록 입구가 하늘을 덜 보여 어둡다(가림). 세기는 실제 잔 사진처럼 비친 벽이 또렷하도록 물리값의 2.4배 */
function coffeeWall(mat: THREE.MeshStandardMaterial) {
  const uMug = { value: new THREE.Vector4(0, 0, 3.6, 0) }
  /** 방 환경 반사를 줄여 둔 몫을 벽 밝기에선 되돌린다(lighting.ts 가 COFFEE_ENV 로 맞춘다) */
  const uEnvUndo = { value: 1 }
  mat.customProgramCacheKey = () => 'coffee-wall'
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uMug = uMug
    sh.uniforms.uEnvUndo = uEnvUndo
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCoffeeW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvCoffeeW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCoffeeW;\nuniform vec4 uMug;\nuniform float uEnvUndo;')
      .replace('void main() {', `${COFFEE_WALL_GLSL}\nvoid main() {`)
      .replace(
        '#include <opaque_fragment>',
        `{
          vec3 I = normalize(vCoffeeW - cameraPosition);
          vec3 R = reflect(I, vec3(0.0, 1.0, 0.0));
          vec2 o = vCoffeeW.xz - uMug.xy;
          float a = dot(R.xz, R.xz);
          if (a > 1e-6 && R.y > 0.0) {
            float t = coffeeExit(o, R.xz);
            vec3 hit = vCoffeeW + t * R;
            float h = clamp((hit.y - vCoffeeW.y) / max(0.01, uMug.w - vCoffeeW.y), 0.0, 1.0);
            // 입구 테두리는 둥글다 — 비친 호의 끝을 아주 조금 부드럽게
            float onWall = 1.0 - smoothstep(uMug.w - 0.08, uMug.w + 0.03, hit.y);
            vec3 irr = coffeeWallIrradiance(hit);
            vec3 wallL = irr * RECIPROCAL_PI * vec3(0.88, 0.84, 0.77) * mix(0.32, 1.0, smoothstep(0.0, 1.0, h));
            float cosT = clamp(dot(-I, vec3(0.0, 1.0, 0.0)), 0.0, 1.0);
            float F = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
            // 입구 위 둥근 테 — 벽 바로 위로 빠져나가는 얇은 띠는 빛을 받는 테 윗면이 비친다(비친 입구의 밝은 금)
            float lip = smoothstep(uMug.w - 0.02, uMug.w + 0.03, hit.y) * (1.0 - smoothstep(uMug.w + 0.05, uMug.w + 0.16, hit.y));
            vec3 lipL = irr * RECIPROCAL_PI * vec3(0.88, 0.84, 0.77) * 1.15;
            vec3 sky = vec3(0.0);
            #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
              // 입구 밖으로 빠져나가는 줄 — 방(천장 · 창 · 램프)이 비친다. 벽에 막히는 줄에는 방이 비치지 않는다
              sky = getIBLRadiance(normalize(vViewPosition), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.04) * uEnvUndo;
            #endif
            outgoingLight += (wallL * onWall + lipL * lip + sky * (1.0 - onWall) * (1.0 - lip)) * F * 2.4;
          }
        }
        #include <opaque_fragment>`,
      )
  }
  return {
    set(x: number, z: number, r: number, rimY: number) {
      uMug.value.set(x, z, r, rimY)
    },
    uEnvUndo,
  }
}

/** 커피 수면 셰이더의 도우미 — 잔 안쪽 벽(세로 원기둥: uMug = 축 x · z, 반지름, 입구 높이)에 닿는 빛 */
const COFFEE_WALL_GLSL = /* glsl */ `
// 원기둥 안의 점(축에서 o)에서 d 쪽으로 — 벽에 닿기까지의 거리(xz 기준 매개변수)
float coffeeExit(vec2 o, vec2 d) {
  float a = max(1e-6, dot(d, d));
  float b = dot(o, d);
  return (-b + sqrt(max(0.0, b * b - a * (dot(o, o) - uMug.z * uMug.z)))) / a;
}
// 벽의 점에서 빛 쪽(세계 방향 L)으로 — 맞은편 벽을 넘어 입구 위로 빠져나가면 빛을 받는다(잔이 제 그림자를 진다)
float coffeeLit(vec3 p, vec3 L) {
  if (L.y <= 0.0) return 0.0;
  vec2 o = (p.xz - uMug.xy) * 0.999;
  float y = p.y + coffeeExit(o, L.xz) * L.y;
  return smoothstep(uMug.w - 0.25, uMug.w + 0.25, y);
}
// 벽의 점 p(세계)가 받는 빛 — 반구광 · 주변광 · 방 환경 · 해 · 화면 빛 · 램프. 법선은 축을 향한 안쪽
vec3 coffeeWallIrradiance(vec3 p) {
  vec3 nW = vec3(-normalize(p.xz - uMug.xy), 0.0).xzy;
  vec3 nV = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
  vec3 pV = (viewMatrix * vec4(p, 1.0)).xyz;
  vec3 irr = getAmbientLightIrradiance(ambientLightColor);
  #if NUM_HEMI_LIGHTS > 0
    for (int i = 0; i < NUM_HEMI_LIGHTS; i++) irr += getHemisphereLightIrradiance(hemisphereLights[i], nV);
  #endif
  #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
    irr += getIBLIrradiance(nV) * uEnvUndo;
  #endif
  #if NUM_DIR_LIGHTS > 0
    for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
      vec3 Lv = directionalLights[i].direction;
      vec3 Lw = normalize((vec4(Lv, 0.0) * viewMatrix).xyz);
      irr += directionalLights[i].color * max(dot(nV, Lv), 0.0) * coffeeLit(p, Lw);
    }
  #endif
  #if NUM_POINT_LIGHTS > 0
    for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
      vec3 lv = pointLights[i].position - pV;
      float d = length(lv);
      vec3 Lv = lv / d;
      vec3 Lw = normalize((vec4(Lv, 0.0) * viewMatrix).xyz);
      irr += pointLights[i].color * getDistanceAttenuation(d, pointLights[i].distance, pointLights[i].decay) * max(dot(nV, Lv), 0.0) * coffeeLit(p, Lw);
    }
  #endif
  #if NUM_SPOT_LIGHTS > 0
    for (int i = 0; i < NUM_SPOT_LIGHTS; i++) {
      vec3 lv = spotLights[i].position - pV;
      float d = length(lv);
      vec3 Lv = lv / d;
      vec3 Lw = normalize((vec4(Lv, 0.0) * viewMatrix).xyz);
      float cone = getSpotAttenuation(spotLights[i].coneCos, spotLights[i].penumbraCos, dot(Lv, spotLights[i].direction));
      irr += spotLights[i].color * cone * getDistanceAttenuation(d, spotLights[i].distance, spotLights[i].decay) * max(dot(nV, Lv), 0.0) * coffeeLit(p, Lw);
    }
  #endif
  return irr;
}
`
