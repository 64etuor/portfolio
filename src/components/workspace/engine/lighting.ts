// 빛과 낮 · 밤 — 해 · 하늘 · 채움빛 · 스탠드 · 모니터 불빛, 그리고 그 모두를 한 값(0 낮 · 1 밤)으로 잇는 전환.
import * as THREE from 'three'
import { Spring } from '../anim'
import { LIGHTING, type ThemeId } from '../theme'
import { DAYNIGHT_S, SCREEN_ON_S } from './constants'
import type { Ctx } from './ctx'
import { CLEAR, type Weather } from '../weather'

/** 날씨가 바뀌면 이만큼(초)에 걸쳐 스민다 — 처음 받은 날씨도 맑은 방(첫 사진)에서 이렇게 번져 든다 */
const WEATHER_S = 3.2
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export type Lights = ReturnType<typeof createLighting>

/** 커피 수면이 재질 그대로 받는 방 환경 반사(방 전체 세기에 대한 비) — 잔 속은 머그 벽이 방을 가린다. 다 받으면 비스듬히 볼 때(첫 화면에서 물러나는 비행)
 *  프레넬로 커진 반사가 수면 전체를 우유처럼 희게 띄운다. 그래서 반사는 수면 셰이더(room/props.ts coffeeWall)가 가려 가며 맡고 재질 몫은 옅은 윤기만 */
const COFFEE_ENV = 0.08

export function createLighting(ctx: Ctx, narrowDevice: boolean) {
  const { opts, scene, room, deck, renderer } = ctx
  // 재질에 환경을 직접 건다 — scene.environment 만 쓰면 재질의 envMapIntensity 는 무시되고 scene.environmentIntensity 가 쓰인다(같은 텍스처라 셰이더는 같다)
  const coffeeMat = room.mug.coffee.material as THREE.MeshStandardMaterial
  coffeeMat.envMap = scene.environment
  // 수면이 비추는 안쪽 벽(room/props.ts coffeeWall)은 방 환경을 줄이지 않고 받는다
  ;(room.mug.coffee.userData.envUndo as { value: number }).value = 1 / COFFEE_ENV

  // ── 빛 ────────────────────────────────────────────────────
  const hemi = new THREE.HemisphereLight('#ffffff', '#000000', 1)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight('#ffffff', 1)
  sun.position.set(-420, 320, 250)
  sun.target.position.set(10, 90, 30)
  sun.castShadow = true
  // 해 그림자는 방 전체를 덮어 텍셀이 크다 — 넓은 화면에선 4096 으로 창살 그림자 가장자리를 또렷하게
  sun.shadow.mapSize.setScalar(narrowDevice ? 2048 : 4096)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.8
  {
    const c = sun.shadow.camera
    c.left = -260
    c.right = 260
    c.top = 260
    c.bottom = -200
    c.near = 100
    c.far = 1200
  }
  scene.add(sun, sun.target)
  const fill = new THREE.DirectionalLight('#ffffff', 0.25)
  fill.position.set(300, 120, 400)
  scene.add(fill)
  const lamp = new THREE.SpotLight('#ffd6a0', 0, 0, 0.78, 0.7, 0)
  room.lampHead.getWorldPosition(lamp.position)
  lamp.target = room.lampTarget
  lamp.castShadow = true
  lamp.shadow.mapSize.setScalar(narrowDevice ? 1024 : 2048)
  lamp.shadow.bias = -0.0006
  lamp.shadow.normalBias = 0.5
  lamp.shadow.camera.near = 2
  lamp.shadow.camera.far = 400
  scene.add(lamp)
  // 모니터 불빛 — 거리 제곱으로 사라진다(cm 단위라 세기가 크다): 키보드 · 책상 앞만 푸르게 적신다
  const glow = new THREE.PointLight('#9cc8ff', 0, 0, 2)
  glow.position.copy(room.screenGlowAt)
  scene.add(glow)

  // ── 테마 ──────────────────────────────────────────────────
  /** 0 = 낮, 1 = 밤 — 창 밖이 노을을 지나 천천히 넘어가도록 한 값으로 모든 빛을 잇는다 */
  let dayNight = opts.theme === 'dark' ? 1 : 0
  let dayNightGoal = dayNight
  const cA = new THREE.Color()
  const cB = new THREE.Color()
  const mixC = (target: THREE.Color, a: string, b: string, k: number) => target.copy(cA.set(a)).lerp(cB.set(b), k)
  const mixN = (a: number, b: number, k: number) => a + (b - a) * k
  /** 블라인드: 낮 · 밤이 정한 길이 + 창에 포인터가 오면 살짝 흔들려 내려오는 몫 */
  let blindBase = 0
  const winHover = new Spring(0, 180, 0.35)
  /** 스탠드: 낮 · 밤이 정한 밝기 — 호버 하이라이트는 그 위에 얹는다(frame) */
  let lampBase = 0
  /** 0 낮 · 1 밤 — 낮엔 햇빛을 이겨야 하니 하이라이트를 더 세게 */
  let nightE = 0
  let bulbBase = 0
  /** 날씨 — 지금 값이 목표 값으로 WEATHER_S 동안 다가간다. 번개(flash)는 따로 튄다 */
  const wx = { cloud: CLEAR.cloud, rain: 0, snow: 0, fog: 0 }
  const wxGoal = { ...wx }
  let storm = false
  let flash = 0
  let nextBolt = 6
  let boltT = -1
  const grey = new THREE.Color('#dfe3e8')
  function applyLighting() {
    const a = LIGHTING.light
    const b = LIGHTING.dark
    const k = dayNight
    const e = k * k * (3 - 2 * k)
    // 창 밖이 먼저 저물고(노을), 방 안 불은 조금 늦게 켜진다
    room.sky.uniforms.uT.value = k
    room.steam.setNight(e)
    room.holo.setNight(e)
    room.setPaperNight(e)
    blindBase = 0.06 + 0.34 * e
    deck.setDark(e)
    mixC(sun.color, a.sun, b.sun, e)
    sun.intensity = mixN(a.sunK, b.sunK, e)
    mixC(hemi.color, a.sky, b.sky, e)
    mixC(hemi.groundColor, a.ground, b.ground, e)
    hemi.intensity = mixN(a.hemiK, b.hemiK, e)
    fill.intensity = mixN(a.hemiK, b.hemiK, e) * 0.25
    scene.environmentIntensity = mixN(a.envK, b.envK, e)
    coffeeMat.envMapIntensity = scene.environmentIntensity * COFFEE_ENV
    lampBase = mixN(a.lampK, b.lampK, e) * 3
    nightE = e
    bulbBase = mixN(a.bulbK, b.bulbK, e)
    glow.intensity = mixN(a.screenK, b.screenK, e) * 900
    renderer.toneMappingExposure = mixN(a.exposure, b.exposure, e)
    const sp = room.surfaces.computer.preview.material
    sp.emissiveIntensity = (0.75 + 0.35 * e) * screenPower
    // 날씨 — 흐리면 해(밤엔 달빛)가 약해져 그림자가 옅어지고, 하늘빛이 잿빛으로 고르게 퍼진다. 낮일수록 크게
    const ck = smooth(0.25, 1, wx.cloud)
    const day = 1 - e
    sun.intensity *= 1 - 0.8 * ck
    sun.color.lerp(grey, 0.6 * ck)
    hemi.color.lerp(grey, 0.45 * ck * day)
    hemi.intensity *= 1 + (0.28 * day - 0.1 * e) * ck
    fill.intensity *= 1 + 0.4 * ck * day
    renderer.toneMappingExposure *= 1 - 0.07 * ck * day - 0.04 * Math.max(wx.rain, wx.snow) * day
    hemi.intensity += flash * mixN(0.9, 0.35, e)
    const u = room.sky.uniforms
    u.uCloud.value = wx.cloud
    u.uRain.value = wx.rain
    u.uSnow.value = wx.snow
    u.uFog.value = wx.fog
    u.uFlash.value = flash
  }
  /** 모니터 화면의 전원(0 꺼짐 · 1 켜짐) — 필름에서 돌아오면 꺼진 채로 시작해 물러나는 동안 켜진다 */
  let screenPower = opts.start?.film ? 0 : 1

  return {
    /** 스탠드 전구의 빛(엔진의 스탠드가 겨누고 세기를 얹는다) */
    lamp,
    applyLighting,
    get lampBase() {
      return lampBase
    },
    get nightE() {
      return nightE
    },
    get bulbBase() {
      return bulbBase
    },
    /** 화면을 바로 켠다(움직임 줄이기) */
    powerOn() {
      screenPower = 1
    },
    /** instant — 넘어가는 빛 없이 바로(멈춰 둔 사이 바뀐 낮 · 밤으로 다시 붙을 때) */
    setTheme(theme: ThemeId, instant = false) {
      dayNightGoal = theme === 'dark' ? 1 : 0
      if (instant && dayNight !== dayNightGoal) {
        dayNight = dayNightGoal
        applyLighting()
        ctx.shadowsDirty = true
      }
    },
    setWeather(w: Weather) {
      wxGoal.cloud = w.cloud
      wxGoal.rain = w.rain
      wxGoal.snow = w.snow
      wxGoal.fog = w.fog
      storm = w.storm
    },
    /** 비 · 눈이 내리는 중(엔진이 창 둘레를 다시 그린다) */
    get falling() {
      return wx.rain > 0.001 || wx.snow > 0.001
    },
    /** 낮 · 밤이 넘어가는 중 · 화면이 켜지는 중이면 true. `flying` = 카메라가 날고 있다 */
    step(dt: number, flying: boolean) {
      let moving = false
      if (dayNight !== dayNightGoal) {
        const step = opts.reducedMotion ? 1 : dt / DAYNIGHT_S
        dayNight = dayNightGoal > dayNight ? Math.min(dayNightGoal, dayNight + step) : Math.max(dayNightGoal, dayNight - step)
        applyLighting()
        // 블라인드가 움직이는 동안은 그림자도 따라 굽는다
        ctx.shadowsDirty = true
        moving = true
      }
      // 날씨가 스미는 중
      let wxMoved = false
      const k = opts.reducedMotion ? 1 : Math.min(1, dt / WEATHER_S)
      for (const key of ['cloud', 'rain', 'snow', 'fog'] as const) {
        const d = wxGoal[key] - wx[key]
        if (d === 0) continue
        wx[key] = Math.abs(d) < 0.002 ? wxGoal[key] : wx[key] + Math.sign(d) * Math.min(Math.abs(d), Math.max(k, 0.002))
        wxMoved = true
      }
      // 번개 — 몇 초에 한 번, 두 번 깜빡이고 스러진다(움직임 줄이기면 치지 않는다)
      if (storm && !opts.reducedMotion && !flying) {
        nextBolt -= dt
        if (nextBolt <= 0) {
          boltT = 0
          nextBolt = 7 + Math.random() * 12
        }
      }
      if (boltT >= 0) {
        boltT += dt
        flash = boltT < 0.08 ? 1 : boltT < 0.16 ? 0.25 : boltT < 0.24 ? 0.8 : Math.max(0, 0.8 * (1 - (boltT - 0.24) / 0.5))
        if (boltT > 0.74) {
          boltT = -1
          flash = 0
        }
        wxMoved = true
      }
      if (wxMoved) {
        applyLighting()
        moving = true
      }
      if (screenPower < 1 && (!opts.start?.film || flying)) {
        screenPower = Math.min(1, screenPower + dt / SCREEN_ON_S)
        applyLighting()
        moving = true
      }
      return moving
    },
    /** 창에 포인터가 오면 블라인드가 흔들린다 */
    stepBlind(dt: number) {
      let moving = false
      winHover.target = !ctx.zone && ctx.hover === 'window' ? 1 : 0
      if (winHover.step(dt, opts.reducedMotion)) {
        ctx.shadowsDirty = true
        moving = true
      }
      room.setBlind(blindBase + 0.035 * winHover.x)
      return moving
    },
  }
}
