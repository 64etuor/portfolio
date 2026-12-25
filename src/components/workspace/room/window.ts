// 창 쪽 — 벽걸이 국기 꽂이(언어), 뒷벽의 진짜 창(낮 · 밤 스위치), 화면 밖 왼쪽 창의 그림자 가림막.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { CITY_RECT, drawCityView } from '../textures'
import { buildFlagpole } from '../flag'
import { WIN } from './constants'
import { mesh, std, type Kit } from './kit'

export function buildWindow(kit: Kit, wallMap: THREE.Texture) {
  const { root, keep } = kit
  // ── 벽걸이 국기 꽂이(언어) — 창 오른쪽 벽, 깃대가 방 쪽 오른쪽 위로 뻗는다 ─────────────
  const flag = buildFlagpole('ko', 16)
  flag.root.position.set(186, 179, 0)
  root.add(flag.root)
  flag.tagAt.add(flag.root.position)

  // ── 창(낮 · 밤 스위치) ─────────────────────────────────────
  // 벽 두께만큼 들어간 창틀 안에 십자 창살 · 유리, 그 너머 멀리 하늘과 지붕들. 밤이 되면 하늘이 노을을 지나
  // 남색으로 가라앉고 건너편 창들에 불이 켜지며, 롤 블라인드가 조금 내려온다.
  const win = new THREE.Group()
  const winPick: THREE.Object3D[] = []
  const DEPTH = 16
  /** 창턱 윗면과 벽 두께 아랫면은 같은 평면이다 — 어느 쪽이 보일지가 정점 계산의 반올림에 달려 있어, 이 둘은 굽지 않는다(batch.ts) */
  const coplanar: THREE.Object3D[] = []
  const paint = std('#f4f1ea', 0.42, 0, { clearcoat: 0.3, clearcoatRoughness: 0.35 })
  const reveal = std('#e6e0d4', 0.9, 0, { map: wallMap })
  // 벽 두께(안쪽 면 넷)
  {
    const top = mesh(new THREE.BoxGeometry(WIN.w, 0.6, DEPTH), reveal, false, true)
    top.position.set(0, WIN.h / 2 + 0.3, -DEPTH / 2)
    const bot = mesh(new THREE.BoxGeometry(WIN.w, 0.6, DEPTH), reveal, false, true)
    bot.position.set(0, -WIN.h / 2 - 0.3, -DEPTH / 2)
    const l = mesh(new THREE.BoxGeometry(0.6, WIN.h, DEPTH), reveal, false, true)
    l.position.set(-WIN.w / 2 - 0.3, 0, -DEPTH / 2)
    const r = mesh(new THREE.BoxGeometry(0.6, WIN.h, DEPTH), reveal, false, true)
    r.position.set(WIN.w / 2 + 0.3, 0, -DEPTH / 2)
    win.add(top, bot, l, r)
    coplanar.push(bot)
  }
  // 벽면의 몰딩(창 둘레) · 창턱
  {
    const C = 4.2
    const casing = new THREE.Shape()
    const ow = WIN.w + C * 2
    const oh = WIN.h + C * 2
    casing.moveTo(-ow / 2, -oh / 2)
    casing.lineTo(ow / 2, -oh / 2)
    casing.lineTo(ow / 2, oh / 2)
    casing.lineTo(-ow / 2, oh / 2)
    casing.lineTo(-ow / 2, -oh / 2)
    const hole = new THREE.Path()
    hole.moveTo(-WIN.w / 2, -WIN.h / 2)
    hole.lineTo(-WIN.w / 2, WIN.h / 2)
    hole.lineTo(WIN.w / 2, WIN.h / 2)
    hole.lineTo(WIN.w / 2, -WIN.h / 2)
    hole.lineTo(-WIN.w / 2, -WIN.h / 2)
    casing.holes.push(hole)
    const cm = mesh(new THREE.ExtrudeGeometry(casing, { depth: 1.2, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.35, bevelSegments: 2 }), paint)
    win.add(cm)
    const sill = mesh(new RoundedBoxGeometry(WIN.w + 12, 2.4, DEPTH + 7, 2, 0.6), paint)
    sill.position.set(0, -WIN.h / 2 - 1.2, -DEPTH / 2 + 3.5)
    win.add(sill)
    coplanar.push(sill)
    winPick.push(cm, sill)
  }
  // 창짝: 테두리 + 십자 창살, 벽 안쪽 중간쯤
  const SASH_Z = -DEPTH + 4
  {
    const bar = (w: number, h: number, x: number, y: number) => {
      const m = mesh(new THREE.BoxGeometry(w, h, 2.4), paint)
      m.position.set(x, y, SASH_Z)
      win.add(m)
      winPick.push(m)
    }
    const F = 2.6
    bar(WIN.w, F, 0, WIN.h / 2 - F / 2)
    bar(WIN.w, F, 0, -WIN.h / 2 + F / 2)
    bar(F, WIN.h, -WIN.w / 2 + F / 2, 0)
    bar(F, WIN.h, WIN.w / 2 - F / 2, 0)
    bar(1.6, WIN.h - F * 2, 0, 0)
    bar(WIN.w - F * 2, 1.6, 0, WIN.h * 0.12)
    // 손잡이
    const knob = mesh(new THREE.CylinderGeometry(0.5, 0.5, 3.2, 10), std('#b9b4aa', 0.3, 0.9))
    knob.position.set(1.8, WIN.h * 0.12 - 3.4, SASH_Z + 1.6)
    win.add(knob)
  }
  // 유리 — 비침만 조금(방 환경이 비친다)
  const glassWin = new THREE.Mesh(
    new THREE.PlaneGeometry(WIN.w - 2, WIN.h - 2),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.08, envMapIntensity: 1.6, depthWrite: false }),
  )
  glassWin.position.z = SASH_Z - 0.2
  glassWin.renderOrder = 4
  win.add(glassWin)
  winPick.push(glassWin)
  // 창 밖(멀리 떨어진 평면, 빛을 받지 않는다) — uT: 0 낮 · 0.5 노을 · 1 밤
  // 모양은 textures.drawCityView 가 층으로 구워 두고(먼 스카이라인 · 가까운 건물과 창 · 앞 나무, 층마다 초점 흐림),
  // 여기서 시간대에 맞춰 색 · 공기 원근 · 불빛을 입힌다.
  const view = drawCityView(5)
  const viewTex = keep(new THREE.DataTexture(view.layers, view.width, view.height, THREE.RGBAFormat))
  const nearTex = keep(new THREE.DataTexture(view.near, view.width, view.height, THREE.RGBAFormat))
  for (const t of [viewTex, nearTex]) {
    t.magFilter = THREE.LinearFilter
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.anisotropy = 8
    t.needsUpdate = true
  }
  const sky = new THREE.ShaderMaterial({
    uniforms: {
      uT: { value: 0 },
      uView: { value: viewTex },
      uNear: { value: nearTex },
      // 날씨(weather.ts) — 구름 · 비 · 눈 · 안개(0‥1), 번쩍임, 비 · 눈이 내려온 시간(초)
      uCloud: { value: 0.15 },
      uRain: { value: 0 },
      uSnow: { value: 0 },
      uFog: { value: 0 },
      uFlash: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `varying vec2 vP; varying vec2 vUv; void main(){ vP = position.xy; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      varying vec2 vUv;
      uniform float uT;
      uniform sampler2D uView;
      uniform sampler2D uNear;
      uniform float uCloud, uRain, uSnow, uFog, uFlash, uTime;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      vec3 tri(vec3 a, vec3 b, vec3 c, float t){ return t < 0.5 ? mix(a, b, t * 2.0) : mix(b, c, t * 2.0 - 1.0); }
      float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
      // 빗줄기 한 겹 — 칸마다 한 줄(있거나 없거나), 바람에 살짝 기울어 내려온다. sc 가 작을수록 가깝고 굵다
      float rainL(vec2 p, float sc, float sp, float seed){
        p.x += p.y * 0.12;
        vec2 q = vec2(p.x * sc, p.y * sc * 0.07 + uTime * sp + seed);
        vec2 id = floor(q);
        float r = h2(id + seed);
        vec2 f = fract(q);
        float x = abs(f.x - 0.5 - (r - 0.5) * 0.7);
        return smoothstep(0.07, 0.0, x) * smoothstep(0.0, 0.25, f.y) * smoothstep(1.0, 0.55, f.y) * step(0.5, r);
      }
      // 눈송이 한 겹 — 칸마다 한 송이, 좌우로 흔들리며 천천히
      float snowL(vec2 p, float sc, float sp, float seed, float rad){
        vec2 q = p * sc + vec2(0.0, uTime * sp + seed);
        vec2 id = floor(q);
        float r = h2(id + seed);
        vec2 c = vec2(0.5 + 0.32 * sin(uTime * (0.6 + r) + r * 6.28), 0.5 + (r - 0.5) * 0.5);
        float d = length(fract(q) - c);
        return smoothstep(rad, rad * 0.3, d) * step(0.35, r);
      }
      void main(){
        float t = clamp(uT, 0.0, 1.0);
        float night = smoothstep(0.55, 0.95, t);
        float y = clamp((vP.y + 40.0) / 130.0, 0.0, 1.0);
        // 하늘 — 지평선 쪽이 밝고 탁하다
        vec3 top = tri(vec3(0.36, 0.58, 0.86), vec3(0.28, 0.30, 0.52), vec3(0.018, 0.03, 0.08), t);
        vec3 hor = tri(vec3(0.84, 0.90, 0.95), vec3(0.99, 0.64, 0.40), vec3(0.10, 0.12, 0.22), t);
        // 흐린 날 — 하늘이 잿빛으로 낮게 깔린다(밝기는 남기고 색을 뺀다), 비 · 눈이면 더 어둡다
        float wet = max(uRain, uSnow * 0.6);
        float gray = smoothstep(0.35, 1.0, uCloud);
        vec3 ovTop = tri(vec3(0.40, 0.43, 0.48), vec3(0.34, 0.30, 0.34), vec3(0.03, 0.035, 0.05), t) * mix(1.0, 0.72, wet);
        vec3 ovHor = tri(vec3(0.56, 0.58, 0.62), vec3(0.52, 0.44, 0.42), vec3(0.08, 0.09, 0.12), t) * mix(1.0, 0.8, wet);
        top = mix(top, ovTop, gray);
        hor = mix(hor, ovHor, gray);
        vec3 c = mix(hor, top, pow(y, 0.7));
        // 구름 — 여러 겹 잡음(가장자리가 부드럽게 풀린다), 구름이 많을수록 낮은 문턱으로 하늘을 덮는다
        float cl = smoothstep(0.5 - 0.42 * uCloud, 0.78 - 0.3 * uCloud, fbm(vP * vec2(0.022, 0.05) + vec2(3.0, 1.0)));
        vec3 cloudC = tri(vec3(1.0, 0.99, 0.97), vec3(1.0, 0.76, 0.62), vec3(0.10, 0.12, 0.20), t);
        cloudC = mix(cloudC, ovTop * 0.86, gray); // 흐린 날의 구름 — 바탕보다 조금 어두운 덩어리
        c = mix(c, cloudC, cl * mix(0.6, 0.85, uCloud) * smoothstep(0.05 - 0.2 * uCloud, 0.45, y));
        // 해(노을로 내려앉는다) · 달 · 별
        vec2 sunP = vec2(-34.0, mix(70.0, -12.0, smoothstep(0.0, 0.6, t)));
        float sd = length(vP - sunP);
        c += vec3(1.0, 0.86, 0.62) * (smoothstep(6.5, 5.0, sd) * 0.9 + exp(-sd / 26.0) * 0.4) * (1.0 - smoothstep(0.45, 0.7, t)) * (1.0 - smoothstep(0.35, 0.85, uCloud));
        float md = length(vP - vec2(20.0, -3.0));
        float moon = smoothstep(4.6, 4.0, md) * (1.0 - 0.5 * smoothstep(3.6, 1.0, length(vP - vec2(21.6, -1.6))));
        c += vec3(0.92, 0.94, 1.0) * (moon * 0.9 + exp(-md / 14.0) * 0.12) * night * (1.0 - smoothstep(0.4, 0.9, uCloud));
        // 별 — 드문드문, 밝기가 제각각, 칸 안 자리도 흩는다(sin 해시는 이웃 칸끼리 닮아 무리 지어 보인다). 도시 불빛에 지평선 쪽은 묻힌다
        vec2 sg = floor(vP * 0.7);
        vec3 sh = fract(vec3(sg.xyx) * vec3(0.1031, 0.1030, 0.0973));
        sh += dot(sh, sh.yxz + 33.33);
        sh = fract((sh.xxy + sh.yxx) * sh.zyx);
        float star = step(0.992, sh.x) * smoothstep(0.22, 0.0, length(fract(vP * 0.7) - 0.25 - sh.yz * 0.5)) * mix(0.35, 1.0, sh.z);
        c += vec3(0.9, 0.93, 1.0) * star * smoothstep(0.7, 1.0, t) * smoothstep(0.3, 0.62, y) * (1.0 - smoothstep(0.2, 0.6, uCloud));

        // 굽은 층은 창으로 보이는 칸만(CITY_RECT), 행이 위에서 아래로
        vec2 cuv = vec2(vUv.x, 1.0 - vUv.y);
        vec4 L = texture2D(uView, cuv);
        vec4 N = texture2D(uNear, cuv);
        // 먼 스카이라인 — 공기에 묻혀 하늘색에 가깝다, 밤엔 점 같은 불빛
        vec3 farC = mix(hor, tri(vec3(0.58, 0.64, 0.72), vec3(0.42, 0.33, 0.42), vec3(0.03, 0.04, 0.075), t), 0.55);
        // 밤엔 하늘보다 한 톤 어두운 실루엣 — 먼 불빛이 하늘에 떠 보이지 않게
        farC = mix(farC, vec3(0.03, 0.038, 0.072), night * 0.65);
        farC += vec3(1.0, 0.8, 0.5) * N.g * night * 0.55;
        c = mix(c, farC, L.r);
        // 가까운 건물 — 면 음영(해 쪽이 밝다) · 꺼진 유리는 하늘을 비추고 · 밤엔 켜진 방
        vec3 wallDay = vec3(0.70, 0.68, 0.64);
        vec3 wallC = tri(wallDay, vec3(0.42, 0.32, 0.34), vec3(0.03, 0.035, 0.05), t) * mix(0.55, 1.12, L.b);
        wallC = mix(wallC, hor, 0.18 * (1.0 - night)); // 공기 원근
        float glass = smoothstep(0.25, 0.45, L.a);
        // 커튼 · 블라인드로 가린 불빛(.85)은 반쯤, 켜진 방(1)은 다
        float lit = smoothstep(0.75, 0.95, L.a);
        // 꺼진 유리는 창마다 하늘을 조금 다르게 비춘다(유리 자리의 음영 채널)
        vec3 glassC = (mix(top * 0.85, hor, 0.3) * mix(0.75, 0.35, t) + vec3(0.02)) * mix(0.8, 1.16, L.b);
        // 켜진 방의 색 — 창 칸마다 전구색 · 형광 흰빛 · 가끔 푸른 화면 빛
        float hw = h2(floor(vP * vec2(0.62, 0.34)) + 3.7);
        vec3 roomC = hw < 0.14 ? vec3(0.72, 0.84, 1.0) : mix(vec3(1.0, 0.72, 0.4), vec3(0.97, 0.92, 0.84), h2(floor(vP * vec2(0.62, 0.34)))) ;
        roomC *= 1.25;
        vec3 midC = mix(wallC, glassC, glass * 0.85);
        midC = mix(midC, roomC, lit * night);
        c = mix(c, midC, L.g);
        // 바로 앞 나무 — 초점 밖, 역광이라 어둡다
        vec3 leafC = tri(vec3(0.22, 0.32, 0.18), vec3(0.14, 0.11, 0.10), vec3(0.008, 0.012, 0.016), t) * mix(0.6, 1.35, N.b);
        c = mix(c, leafC, N.r * 0.96);
        // 항공 장애등 — 탑 · 안테나 끝의 붉은 불(밤에 또렷, 낮엔 희미하게)
        c += vec3(1.0, 0.14, 0.08) * N.a * mix(0.35, 1.6, night) * (1.0 - N.r);
        // 안개 · 빗기 — 멀수록 하늘빛에 묻힌다(먼 스카이라인은 거의 지워지고, 가까운 건물은 반쯤, 나무는 조금)
        float haze = max(uFog, max(uRain, uSnow) * 0.45);
        vec3 hazeC = mix(hor, vec3(lum(hor)), 0.6) * mix(0.97, 0.85, night);
        c = mix(c, hazeC, haze * (L.r * 0.7 + L.g * 0.38 + N.r * 0.15 + (1.0 - max(L.r, max(L.g, N.r))) * 0.25));
        // 비 · 눈 — 세 겹(먼 · 중간 · 가까운), 낮엔 밝은 줄, 밤엔 도시 불빛을 받은 희미한 줄
        vec3 dropC = mix(vec3(0.86, 0.89, 0.93), vec3(0.32, 0.34, 0.42), night);
        if (uRain > 0.001) {
          float r = rainL(vP, 0.55, 9.0, 0.0) * 0.45 + rainL(vP, 0.32, 13.0, 7.0) * 0.7 + rainL(vP, 0.18, 19.0, 13.0);
          c = mix(c, dropC, clamp(r * uRain * mix(0.5, 0.38, night), 0.0, 0.6));
        }
        if (uSnow > 0.001) {
          float sn = snowL(vP, 0.18, 0.9, 0.0, 0.14) * 0.6 + snowL(vP, 0.11, 1.4, 5.0, 0.12) * 0.85 + snowL(vP, 0.07, 2.1, 11.0, 0.09);
          c = mix(c, mix(vec3(0.97), vec3(0.62, 0.66, 0.74), night), clamp(sn * uSnow, 0.0, 0.9));
        }
        // 번개 — 하늘 전체가 잠깐 희게, 위쪽이 더
        c += vec3(0.62, 0.68, 0.85) * uFlash * (0.35 + 0.65 * y);
        // 낮엔 밖이 안보다 밝다(살짝 넘친 노출)
        c *= mix(mix(1.12, 1.0, smoothstep(0.3, 0.6, t)), 1.0, gray);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  sky.toneMapped = false
  // 창으로 보이는 칸만 — vP(평면 좌표)는 그대로 두고 판을 그 칸으로 옮긴다
  const { x0, x1, y0, y1 } = CITY_RECT
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), sky)
  skyMesh.position.set(0, 20, -90)
  win.add(skyMesh)
  // 롤 블라인드 — 위에 말린 통과, 밤이면 조금 내려오는 천
  const blindRoll = mesh(new THREE.CylinderGeometry(1.6, 1.6, WIN.w - 1, 16), std('#e9e2d4', 0.8))
  blindRoll.rotation.z = Math.PI / 2
  blindRoll.position.set(0, WIN.h / 2 - 2.2, -2.4)
  win.add(blindRoll)
  const blind = new THREE.Group()
  blind.position.set(0, WIN.h / 2 - 2.4, -2.6)
  const cloth = mesh(
    new THREE.PlaneGeometry(WIN.w - 2, 1).translate(0, -0.5, 0),
    std('#efe7d8', 0.92, 0, { side: THREE.DoubleSide, transmission: 0.35, thickness: 0.2, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color('#fff6e6') }),
    true,
    true,
  )
  blind.add(cloth)
  const rail = mesh(new THREE.BoxGeometry(WIN.w - 1.6, 1.2, 0.8), std('#d9d2c4', 0.5))
  blind.add(rail)
  const pull = mesh(new THREE.TorusGeometry(0.8, 0.18, 6, 14), std('#cfc8ba', 0.5))
  blind.add(pull)
  win.add(blind)
  winPick.push(blindRoll, cloth, rail)
  const setBlind = (k: number) => {
    const len = Math.max(0.5, WIN.h * k)
    cloth.scale.y = len
    rail.position.y = -len
    pull.position.y = -len - 1.6
  }
  setBlind(0.06)
  win.position.set(WIN.x, WIN.y, 0)
  root.add(win)
  for (const o of winPick) o.traverse((x) => (x.userData.action = 'daynight'))

  // ── 창 가림막(화면 밖 왼쪽) — 그림자만 드리운다 ─────────────
  const windowCaster = new THREE.Group()
  const casterMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  const piece = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), casterMat)
    m.position.set(x, y, z)
    m.castShadow = true
    windowCaster.add(m)
  }
  // 창 구멍: y 70..250, z 40..230 (왼쪽 벽 x = -230 평면)
  piece(4, 120, 600, 0, 310, 140) // 구멍 위
  piece(4, 80, 600, 0, 30, 140) // 구멍 아래
  piece(4, 180, 200, 0, 160, -60) // 구멍 뒤
  piece(4, 180, 200, 0, 160, 330) // 구멍 앞
  piece(5, 180, 5, 0, 160, 135) // 세로 창살
  piece(5, 5, 190, 0, 160, 135) // 가로 창살
  windowCaster.position.set(-230, 0, 0)
  root.add(windowCaster)

  return { flag, sky, setBlind, winPick, windowCaster, blind, coplanar, glass: glassWin as THREE.Object3D }
}
