// 바닥 — 사진 스튜디오의 무광 배경지(심리스). 강판이 이 위에 놓여 있고, 카메라는 비스듬히 내려다본다.
//
// 바닥이 받는 것 셋:
//  · 오른쪽 아래 앞에서 드는 스포트 — 바닥에 밝은 웅덩이(핫스팟)를 만들고 멀어질수록 가라앉는다.
//  · 판의 그림자 — 바로 밑의 짙은 접지 그늘 + 빛 반대쪽(왼쪽 위)으로 번지는 부드러운 그림자. 판이 들리면 퍼지고 옅어진다.
//  · 켜진 유리 키의 빛 — 판 가장자리를 넘어 바닥까지 번지는 제 색.
// 좌표는 바닥 평면의 자기 좌표(px). 그림자 상자는 엔진이 판의 자세를 바닥에 투영해 넘긴다.
import * as THREE from 'three'

export const MAX_FLOOR_SHADOWS = 2
const FLOOR_SIZE = 60000

export function createFloor() {
  const uniforms = {
    uNear: { value: new THREE.Color() },
    uFar: { value: new THREE.Color() },
    uHot: { value: new THREE.Color() },
    uHotK: { value: 0 },
    uHotPos: { value: new THREE.Vector2() },
    uHotR: { value: 900 },
    uShadowK: { value: 0.4 },
    /** 그림자 상자: xy = 가운데, zw = 반 크기 */
    uBox: { value: Array.from({ length: MAX_FLOOR_SHADOWS }, () => new THREE.Vector4()) },
    /** 모서리 반경 · 회전(라디안) · 들린 높이(px) · 보임 */
    uBoxMeta: { value: Array.from({ length: MAX_FLOOR_SHADOWS }, () => new THREE.Vector4()) },
    /** 켜진 키 빛: xy = 자리, z = 반경, w = 세기 */
    uGlow: { value: new THREE.Vector4() },
    uGlowTone: { value: new THREE.Color() },
    /** 화면 위쪽(먼 바닥)으로 가라앉는 기준 */
    uSpan: { value: 1000 },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    // 배경지 — 언제나 맨 뒤(일어선 TV 가 바닥 평면을 뚫고 나가도 잘리지 않게)
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vL;
      void main(){ vL = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      #define MAXS ${MAX_FLOOR_SHADOWS}
      uniform vec3 uNear, uFar, uHot, uGlowTone; uniform float uHotK, uHotR, uShadowK, uSpan;
      uniform vec2 uHotPos; uniform vec4 uBox[MAXS]; uniform vec4 uBoxMeta[MAXS]; uniform vec4 uGlow;
      varying vec2 vL;
      float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        // 가까운 바닥 → 먼 바닥(화면 위)으로 가라앉는다
        vec3 c = mix(uNear, uFar, smoothstep(-uSpan * 0.6, uSpan * 1.4, vL.y));
        // 스포트 웅덩이
        float hd = length((vL - uHotPos) / vec2(1.25, 1.0));
        c = mix(c, uHot, uHotK * exp(-pow(hd / uHotR, 2.0)));

        float sh = 0.0;
        for (int i = 0; i < MAXS; i++) {
          vec4 B = uBox[i]; vec4 M = uBoxMeta[i];
          if (M.w <= 0.0) continue;
          float ca = cos(M.y), sa = sin(M.y);
          float lift = M.z;
          // 빛은 오른쪽 아래 앞 → 그림자는 왼쪽 위(먼 쪽)로 밀린다. 높이 뜰수록 더 밀리고 퍼진다
          vec2 off = vec2(-0.55, 0.85) * (58.0 + lift * 0.9);
          vec2 p = vL - B.xy;
          vec2 q = vec2(ca * p.x + sa * p.y, -sa * p.x + ca * p.y);
          vec2 qo = vec2(ca * (p.x - off.x) + sa * (p.y - off.y), -sa * (p.x - off.x) + ca * (p.y - off.y));
          float blur = 44.0 + lift * 0.9;
          float soft = 1.0 - smoothstep(-blur, blur * 1.4, sdBox(qo, B.zw, M.x));
          // 바로 밑 접지 그늘 — 판이 들리면 사라진다
          float contact = (1.0 - smoothstep(-3.0, 6.0, sdBox(q, B.zw, M.x))) * exp(-lift / 18.0);
          sh = max(sh, (soft * 0.7 + contact * 0.55) * M.w / (1.0 + lift / 160.0));
        }
        c *= 1.0 - clamp(sh, 0.0, 1.0) * uShadowK;

        // 켜진 유리 키의 빛이 바닥까지 번진다
        float gd = length(vL - uGlow.xy);
        // 가우스로 끊는다 — 지수 꼬리는 어두운 바닥(선형 0.01)에선 화면 전체를 물들인다
        float gr = gd / max(uGlow.z, 1.0);
        c += uGlowTone * uGlow.w * (exp(-gr * gr) * 0.3 + exp(-gr * gr * 0.25) * 0.03);

        // 배경지 결(아주 옅은 잡음) — 밴딩도 숨긴다. 곱으로 건다: 컴포저 타깃은 선형이라
        // 더하면 어두운 바닥(≈0.004)이 음수로 잘려 검게 꺼지고 파란 채널만 살아남는다
        c *= 1.0 + (hash(floor(vL * 0.7)) - 0.5) * 0.08;
        // Neutral 톤매핑은 min(r,g,b)로 정한 같은 양을 세 채널에서 뺀다 — 어두운 회색은
        // 거의 0으로 꺼지고 파란 채널만 남아 남색이 된다. 바닥은 sRGB로 고른 색이 그대로
        // 나와야 하므로 그 오프셋을 미리 되돌려 둔다(압축 구간 0.76 아래에서 정확)
        float m = max(min(c.r, min(c.g, c.b)), 0.0);
        float xm = m < 0.04 ? sqrt(m) * 0.4 : m + 0.04;
        c += xm - m;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  // 자기 좌표가 곧 px 가 되게 크기를 기하에 굽는다(메시 scale 은 1)
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE), material)
  mesh.renderOrder = -10
  mesh.raycast = () => {}
  return { mesh, uniforms }
}
