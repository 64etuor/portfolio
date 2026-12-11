// x-boule 행위자 구성 — 에이전트 노드 · attention latch · 사람 승인 노드(+링크) · kill 스위치의 three.js 생성만.
// 클릭 판정용 투명 구(hit)는 material.visible=false — 그리지 않고 레이캐스트만 받는다.

import type * as THREE from 'three'
import type { ThreeContext } from '../_host/three/types'
import { AGENTS, BREACH, HUMAN, KILL_SWITCH, PALETTE, STAGE_X } from './data'
import { type Addons, fatLines, glowBasic, hdr } from './build'
import { pipeY, pipeZ } from './model'

const hitSphere = (T: ThreeContext['THREE'], r: number) => new T.Mesh(new T.SphereGeometry(r, 12, 8), new T.MeshBasicMaterial({ visible: false }))

export interface AgentHandle {
  group: THREE.Group
  core: THREE.Mesh
  coreMat: THREE.MeshBasicMaterial
  shell: THREE.Mesh
  shellMat: THREE.MeshBasicMaterial
  halo: THREE.Sprite
  haloMat: THREE.SpriteMaterial
  orbit: THREE.Mesh
  orbitMat: THREE.MeshBasicMaterial
  tetherMat: THREE.LineBasicMaterial
  home: THREE.Vector3
  hit: THREE.Mesh
}

export function buildAgents(ctx: ThreeContext, dot: THREE.Texture): AgentHandle[] {
  const T = ctx.THREE
  const coreGeo = new T.IcosahedronGeometry(0.15, 1)
  const shellGeo = new T.IcosahedronGeometry(0.27, 0)
  const orbitGeo = new T.TorusGeometry(0.42, 0.006, 6, 72)
  return AGENTS.map((a) => {
    const group = new T.Group()
    const coreMat = new T.MeshBasicMaterial({ color: hdr(T, PALETTE.teal, 2) })
    const core = new T.Mesh(coreGeo, coreMat)
    const shellMat = glowBasic(T, PALETTE.teal, 0.9, 0)
    shellMat.wireframe = true
    const shell = new T.Mesh(shellGeo, shellMat)
    const haloMat = new T.SpriteMaterial({ map: dot, color: hdr(T, PALETTE.teal, 1), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })
    const halo = new T.Sprite(haloMat)
    halo.scale.setScalar(1.3)
    const orbitMat = glowBasic(T, PALETTE.cyan, 0.9, 0)
    const orbit = new T.Mesh(orbitGeo, orbitMat)
    const hit = hitSphere(T, 0.55)
    group.add(core, shell, halo, orbit, hit)
    const home = new T.Vector3(...a.home)
    group.position.copy(home)

    // 담당 단계로 내려가는 가는 연결선(행동 채널)
    const sx = STAGE_X[a.stage]
    const tetherGeo = new T.BufferGeometry().setFromPoints([home, new T.Vector3(sx, pipeY(sx), pipeZ(sx))])
    const tetherMat = new T.LineBasicMaterial({ color: hdr(T, PALETTE.teal, 0.6), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })
    ctx.scene.add(group, new T.Line(tetherGeo, tetherMat))
    return { group, core, coreMat, shell, shellMat, halo, haloMat, orbit, orbitMat, tetherMat, home, hit }
  })
}

/** attention latch — 위/아래 반원 두 개가 닫혀 에이전트를 붙든다. */
export function buildLatch(ctx: ThreeContext) {
  const T = ctx.THREE
  const group = new T.Group()
  const mat = glowBasic(T, PALETTE.amber, 2.2, 0)
  const geo = new T.TorusGeometry(0.42, 0.024, 8, 48, Math.PI)
  const upper = new T.Mesh(geo, mat)
  const lower = new T.Mesh(geo, mat)
  lower.rotation.z = Math.PI
  const pinMat = glowBasic(T, PALETTE.amber, 1.4, 0)
  const pin = new T.Mesh(new T.TorusGeometry(0.58, 0.006, 6, 72), pinMat)
  group.add(upper, lower, pin)
  ctx.scene.add(group)
  return { group, upper, lower, mat, pin, pinMat }
}

/** 사람 승인 노드 — 봉투 밖 핸드오프 쪽. latch 에 걸린 에이전트로 점선 링크. */
export function buildHuman(ctx: ThreeContext, A: Addons, dot: THREE.Texture) {
  const T = ctx.THREE
  const group = new T.Group()
  group.position.set(...HUMAN)
  const coreMat = new T.MeshBasicMaterial({ color: hdr(T, PALETTE.human, 1.6), transparent: true, opacity: 0 })
  const core = new T.Mesh(new T.OctahedronGeometry(0.24, 0), coreMat)
  const haloMat = new T.SpriteMaterial({ map: dot, color: hdr(T, PALETTE.human, 1), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })
  const halo = new T.Sprite(haloMat)
  halo.scale.setScalar(1.6)
  const padMat = glowBasic(T, PALETTE.human, 0.8, 0)
  const pad = new T.Mesh(new T.RingGeometry(0.42, 0.45, 64), padMat)
  pad.rotation.x = -Math.PI / 2
  pad.position.y = -HUMAN[1] + 0.02
  const stemMat = new T.LineBasicMaterial({ color: hdr(T, PALETTE.human, 0.5), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })
  const stem = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, -HUMAN[1] + 0.02, 0), new T.Vector3(0, -0.3, 0)]), stemMat)
  const hit = hitSphere(T, 0.7)
  group.add(core, halo, pad, stem, hit)

  // 링크: HUMAN 원점 → latch 위치(스케일로 그려 나간다)
  const d = new T.Vector3(...BREACH.latch).sub(group.position)
  const link = fatLines(T, A, [0, 0, 0, d.x, d.y, d.z], PALETTE.human, 1.4, true)
  const linkGroup = new T.Group()
  linkGroup.position.copy(group.position)
  linkGroup.add(link.line)
  ctx.scene.add(group, linkGroup)
  return { group, core, coreMat, halo, haloMat, padMat, stemMat, hit, linkGroup, linkMat: link.mat }
}

/** kill 스위치 — 바닥 받침 + 버섯 캡. 누르면 캡이 내려가고 붉게 켜진다. */
export function buildKillSwitch(ctx: ThreeContext) {
  const T = ctx.THREE
  const group = new T.Group()
  group.position.set(...KILL_SWITCH)
  const baseMat = new T.MeshBasicMaterial({ color: new T.Color('#0c1418'), transparent: true, opacity: 0 })
  const base = new T.Mesh(new T.CylinderGeometry(0.42, 0.48, 0.22, 40), baseMat)
  base.position.y = 0.11
  const rimMat = glowBasic(T, PALETTE.rust, 1.2, 0)
  const rim = new T.Mesh(new T.TorusGeometry(0.45, 0.012, 6, 64), rimMat)
  rim.rotation.x = -Math.PI / 2
  rim.position.y = 0.225
  const capMat = new T.MeshBasicMaterial({ color: hdr(T, PALETTE.rust, 0.5), transparent: true, opacity: 0 })
  const cap = new T.Mesh(new T.SphereGeometry(0.3, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), capMat)
  cap.scale.y = 0.55
  cap.position.y = 0.3
  const stemMat = new T.MeshBasicMaterial({ color: new T.Color('#1a2428'), transparent: true, opacity: 0 })
  const stem = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.1, 20), stemMat)
  stem.position.y = 0.26
  const ringMat = glowBasic(T, PALETTE.rust, 1.6, 0)
  const ring = new T.Mesh(new T.RingGeometry(0.62, 0.64, 72), ringMat)
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.01
  const hit = hitSphere(T, 0.8)
  hit.position.y = 0.3
  group.add(base, rim, stem, cap, ring, hit)
  ctx.scene.add(group)
  return { group, base, baseMat, rimMat, cap, capMat, stemMat, ring, ringMat, hit }
}
