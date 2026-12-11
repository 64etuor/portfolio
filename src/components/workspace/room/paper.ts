// 책 더미 · 이력서 — 프린터가 뽑아 내는 한 장 이력서와, 이미 뽑혀 프린터 옆에 쌓인 전체 이력서 더미.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { tex } from '../textures'
import { DESK_Y, STACK_DX } from './constants'
import { blob, holeMesh, mesh, previewPlane, std, type Kit } from './kit'
import type { Room, Surface } from '.'

/** 출력 진행(0‥1): 0‥OUT 출구에서 끝까지 밀려 나옴 → OUT‥HOLD 받침에 다 나온 채 잠깐 멈춤 →
 *  HOLD‥1 들려 더미 위로 옮겨 얹힘(카메라도 이때 함께 다가가 화면을 채운다) */
const PRINT_OUT = 0.5
export const PRINT_HOLD = 0.62

export function buildPaper(kit: Kit, { beige, beigeDark }: { beige: THREE.MeshStandardMaterial; beigeDark: THREE.MeshStandardMaterial }) {
  const { root, keep, blobTex, onDesk } = kit
  // ── 책 더미 ──────────────────────────────────────────────
  const books = new THREE.Group()
  const bookSpecs: [number, number, number, string, number][] = [
    [24, 3.2, 17, '#3c4a5c', 0],
    [22, 2.6, 15.5, '#b4532f', 0.08],
    [20, 3.4, 14, '#e2d9c6', -0.06],
  ]
  let by = 0
  for (const [w, h, d, color, ry] of bookSpecs) {
    const b = new THREE.Group()
    const cover = mesh(new RoundedBoxGeometry(w, h, d, 2, 0.3), std(color, 0.7))
    b.add(cover)
    const pages = mesh(new THREE.BoxGeometry(w - 0.6, h - 0.8, d - 0.6), std('#f3eee2', 0.85))
    pages.position.x = 0.4
    b.add(pages)
    b.position.y = by + h / 2
    b.rotation.y = ry
    by += h
    books.add(b)
  }
  onDesk(books, 2, 16, 0.12)
  const bBlob = blob(blobTex, 34, 26, 0.5)
  bBlob.position.set(2, DESK_Y + 0.06, 16)
  root.add(bBlob)

  // ── 이력서(종이 더미) ──────────────────────────────────────
  // 전체 이력서 더미의 자리 — 프린터 출구 축의 왼쪽. 뽑힌 한 장은 그 위에 얹힌다
  const STACK = { x: 34 + STACK_DX, z: 46, ry: 0.04 }
  /** 더미 맨 위 장보다 살짝 위 */
  const ON_STACK = 0.36
  const PW = 21
  const PH = 29.7
  const paperMat = std('#f7f5ef', 0.88, 0, { sheen: 0.3, sheenRoughness: 0.9 })
  const PAPER_DAY = new THREE.Color('#f7f5ef')
  const PAPER_NIGHT = new THREE.Color('#2b2722')
  // 종이 위 실제 페이지 사진에 입히는 톤 — 방 조명을 받으면 하얗게 떠서, 넘어간 뒤의 실물 종이(크림 · 섬유결)와 색이 툭 바뀐다.
  // 낮엔 실물 종이와 같은 크림으로 맞추고, 밤엔 사진이 이미 밤 종이라 그대로(흰색)
  const PHOTO_DAY = new THREE.Color('#fffaed').multiplyScalar(1.05)
  const WHITE = new THREE.Color('#ffffff')
  let nightK = 0
  const photoTint = (out: THREE.Color) => out.copy(PHOTO_DAY).lerp(WHITE, nightK)
  const paperStack = new THREE.Group()
  // 종이는 처음엔 프린터 속에 있다 — feed 가 프린터 출구에서 책상 자리까지 움직인다(printer.set)
  const feed = new THREE.Group()
  paperStack.add(feed)
  // 한 장 이력서 — 종이 한 장(그 위에 인쇄면)
  {
    const sheet = mesh(new THREE.PlaneGeometry(PW, PH), paperMat, false, true)
    sheet.rotation.x = -Math.PI / 2
    sheet.position.y = 0.05
    feed.add(sheet)
  }
  const paperAnchor = new THREE.Object3D()
  paperAnchor.rotation.x = -Math.PI / 2
  paperAnchor.position.y = 0.16
  feed.add(paperAnchor)
  const paperCanvas = document.createElement('canvas')
  const paperTex = keep(tex(paperCanvas))
  const paperGeo = new THREE.PlaneGeometry(PW, PH, 10, 14)
  {
    // 오른쪽 아래 모서리가 살짝 들린 종이
    const p = paperGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const u = (p.getX(i) / PW + 0.5) * 1
      const v = 1 - (p.getY(i) / PH + 0.5)
      p.setZ(i, Math.pow(Math.max(0, u + v - 1.35), 2) * 2.4)
    }
    paperGeo.computeVertexNormals()
  }
  // 프린터 출구보다 뒤(속)에 있는 종이는 그리지 않는다 — 나오는 만큼만 보인다
  const PRINTER = { x: 34, z: 13, w: 32, d: 20, h: 9.5 }
  const slotZ = PRINTER.z + PRINTER.d / 2
  const slotClip = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(slotZ - 0.2))
  paperMat.clippingPlanes = [slotClip]
  paperMat.clipShadows = true
  const paperPreview = previewPlane(PW, PH, std('#ffffff', 0.86, 0, { map: paperTex, transparent: true, clippingPlanes: [slotClip], clipShadows: true }), paperGeo)
  // 사진 톤은 1 을 살짝 넘는다(방 조명에 눌린 만큼 되살린다) — hex 로는 못 담아 따로 넣는다
  photoTint((paperPreview.material as THREE.MeshStandardMaterial).color)
  paperPreview.castShadow = true
  paperAnchor.add(paperPreview)
  const paperHole = holeMesh(PW, PH)
  paperHole.position.z = 0.02
  paperAnchor.add(paperHole)
  // 종이 옆 책상 위의 펜(종이 가장자리에 걸치지 않게 — 실제 페이지가 켜져도 가리지 않는다)
  const pen = new THREE.Group()
  const barrel = mesh(new THREE.CylinderGeometry(0.45, 0.45, 13.5, 16), std('#1c1d22', 0.35, 0.2))
  barrel.rotation.z = Math.PI / 2
  pen.add(barrel)
  const tip = mesh(new THREE.ConeGeometry(0.45, 1.6, 16), std('#c8c8c8', 0.25, 1))
  tip.rotation.z = -Math.PI / 2
  tip.position.x = 7.5
  pen.add(tip)
  const clip = mesh(new THREE.BoxGeometry(4, 0.12, 0.3), std('#c8c8c8', 0.25, 1))
  clip.position.set(-4, 0.5, 0)
  pen.add(clip)
  // 펜은 프린터 출구 앞 오른쪽 책상에(종이 묶음 밖)
  pen.position.set(52 - STACK.x, 0.62 - ON_STACK, 54 - STACK.z)
  pen.rotation.y = -1.9
  paperStack.add(pen)
  // 한 장은 출구에서 곧게 나온 뒤, 들려 왼쪽 전체 이력서 더미 위에 얹힌다 — 둘이 한 묶음이 된다
  // (넘기면 그 아래 전체 이력서가 이어진다 · /resume/summary)
  onDesk(paperStack, STACK.x, STACK.z, STACK.ry)
  paperStack.position.y += ON_STACK
  // 펜은 처음부터 책상에 — 종이와 따로 둔다(자리는 그대로)
  paperStack.updateMatrixWorld(true)
  root.attach(pen)
  const pBlob = blob(blobTex, 30, 38, 0.22)
  pBlob.position.set(STACK.x, DESK_Y + 0.04, STACK.z)
  root.add(pBlob)
  const pBlobMat = pBlob.material as THREE.MeshBasicMaterial

  // ── 프린터(이력서) — 컴퓨터와 같은 베이지. 뒤에 종이 받침, 앞 출구로 이력서가 밀려 나온다 ─────
  const printer = new THREE.Group()
  const prBody = mesh(new RoundedBoxGeometry(PRINTER.w, PRINTER.h - 1.2, PRINTER.d, 4, 1.4), beige)
  prBody.position.y = (PRINTER.h - 1.2) / 2 + 0.6
  printer.add(prBody)
  const prFoot = mesh(new RoundedBoxGeometry(PRINTER.w - 3, 1.2, PRINTER.d - 3, 2, 0.4), beigeDark)
  prFoot.position.y = 0.6
  printer.add(prFoot)
  // 위 뚜껑의 이음매 · 오른쪽 조작부(버튼 둘 · 상태 등)
  const prSeam = mesh(new THREE.BoxGeometry(PRINTER.w - 2.4, 0.18, 0.25), std('#8f8676', 0.7), false, false)
  prSeam.position.set(0, PRINTER.h - 2.2, PRINTER.d / 2 - 4)
  printer.add(prSeam)
  const prPanel = mesh(new RoundedBoxGeometry(8, 0.5, 5, 2, 0.2), beigeDark, false, true)
  prPanel.position.set(PRINTER.w / 2 - 6, PRINTER.h - 0.55, PRINTER.d / 2 - 4.2)
  printer.add(prPanel)
  for (const dx of [-1.8, 0.6]) {
    const b = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 20), std('#e9e3d6', 0.5), false, true)
    b.position.set(PRINTER.w / 2 - 6 + dx, PRINTER.h - 0.2, PRINTER.d / 2 - 4.2)
    printer.add(b)
  }
  const prLedMat = new THREE.MeshBasicMaterial({ color: '#3a3a32', toneMapped: false })
  const prLed = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 12), prLedMat)
  prLed.position.set(PRINTER.w / 2 - 3, PRINTER.h - 0.2, PRINTER.d / 2 - 4.2)
  printer.add(prLed)
  // 앞 출구: 어두운 틈 + 아래로 내민 받침
  const prSlot = mesh(new THREE.BoxGeometry(PW + 2, 1.1, 0.4), std('#1f1d1a', 0.8), false, false)
  prSlot.position.set(0, 4.2, PRINTER.d / 2 + 0.02)
  printer.add(prSlot)
  const prTray = mesh(new RoundedBoxGeometry(PW + 3, 0.5, 7, 2, 0.2), beigeDark)
  prTray.position.set(0, 2.2, PRINTER.d / 2 + 3)
  prTray.rotation.x = 0.12
  printer.add(prTray)
  // 뒤의 종이 받침(비스듬히 선 판)과 거기 꽂힌 빈 종이
  const prRest = mesh(new RoundedBoxGeometry(PW + 3, 13, 0.6, 2, 0.25), beigeDark)
  prRest.position.set(0, PRINTER.h + 3.5, -PRINTER.d / 2 + 2)
  prRest.rotation.x = -0.42
  printer.add(prRest)
  const prBlank = mesh(new THREE.PlaneGeometry(PW, 12), paperMat.clone(), false, true)
  ;(prBlank.material as THREE.MeshStandardMaterial).clippingPlanes = null
  prBlank.position.set(0, PRINTER.h + 4.2, -PRINTER.d / 2 + 2.45)
  prBlank.rotation.x = -0.42
  printer.add(prBlank)
  onDesk(printer, PRINTER.x, PRINTER.z, 0)
  const prBlob = blob(blobTex, PRINTER.w + 8, PRINTER.d + 8, 0.45)
  prBlob.position.set(PRINTER.x, DESK_Y + 0.04, PRINTER.z)
  root.add(prBlob)

  // 출력 경로: 프린터 속(출구 뒤) → 출구에서 거의 다 나옴 → 책상의 제자리로 미끄러져 앉음
  const restInv = paperStack.matrixWorld.clone().invert()
  const SLOT_Y = DESK_Y + 4.3
  const pIn = new THREE.Vector3(PRINTER.x, SLOT_Y, slotZ - PH / 2 - 1)
  // 출구 밖으로 끝까지 — 뒤 끝이 틈을 벗어나 받침 위에 놓인다
  const pOut = new THREE.Vector3(PRINTER.x, SLOT_Y - 1.4, slotZ + PH / 2 + 0.6)
  const pRest = new THREE.Vector3().setFromMatrixPosition(paperStack.matrixWorld)
  const qRest = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(paperStack.matrixWorld))
  const qFlat = new THREE.Quaternion()
  const qDroop = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, 0, 0))
  const wPos = new THREE.Vector3()
  const wQuat = new THREE.Quaternion()
  const wMat = new THREE.Matrix4()
  const one = new THREE.Vector3(1, 1, 1)
  // 들어 올려 옮겨 놓는 동안은 부드럽게 가속 · 감속(quintic) — 손으로 옮겨 놓듯
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  let printK = 1
  const printerApi = {
    pick: [prBody, prRest, prBlank, prTray] as THREE.Object3D[],
    get k() {
      return printK
    },
    /** 0 = 프린터 속(안 보임), 1 = 책상 제자리. 그 사이는 출력 중 */
    set(k: number) {
      printK = Math.min(1, Math.max(0, k))
      const a = Math.min(1, printK / PRINT_OUT)
      const b = Math.max(0, (printK - PRINT_HOLD) / (1 - PRINT_HOLD))
      if (printK < PRINT_OUT) {
        wPos.lerpVectors(pIn, pOut, a)
        wQuat.slerpQuaternions(qFlat, qDroop, a)
      } else if (printK < PRINT_HOLD) {
        // 다 나왔다 — 받침 위에서 잠깐 멈춘다
        wPos.copy(pOut)
        wQuat.copy(qDroop)
      } else {
        const e = ease(b)
        wPos.lerpVectors(pOut, pRest, e)
        // 더미 가장자리 · 집게를 넘도록 들어 올려 얹는다
        wPos.y += Math.sin(Math.PI * e) * 3.2
        wQuat.slerpQuaternions(qDroop, qRest, e)
      }
      wMat.compose(wPos, wQuat, one).premultiply(restInv)
      wMat.decompose(feed.position, feed.quaternion, feed.scale)
      feed.visible = printK > 0.001
      pBlobMat.opacity = 0.22 * ease(b)
      // 출력 중엔 프린터가 잘게 떨고, 상태 등이 깜빡인다
      const busy = printK > 0 && printK < PRINT_OUT + 0.02
      printer.position.y = DESK_Y + (busy ? Math.sin(printK * 260) * 0.05 : 0)
      prLedMat.color.set(busy ? (Math.sin(printK * 90) > 0 ? '#7dff9e' : '#2f6b3c') : printK >= 1 ? '#5fd17f' : '#3a3a32')
    },
    /** 제자리에 놓였다고 치고 fn 을 잰다(카메라가 다가갈 자리는 종이가 앉을 자리) */
    rest<T>(fn: () => T): T {
      const k = printK
      this.set(1)
      feed.updateMatrixWorld(true)
      const out = fn()
      this.set(k)
      feed.updateMatrixWorld(true)
      return out
    },
  }

  // ── 전체 이력서 — 이미 뽑혀 프린터 옆에 쌓여 있다(누르면 /resume). 집게로 묶은 몇 장 ─────
  const stackMat = std('#f7f5ef', 0.88, 0, { sheen: 0.3, sheenRoughness: 0.9 })
  const stackCanvas = document.createElement('canvas')
  const stackTex = keep(tex(stackCanvas))
  const stackTopMat = std('#f4f1ea', 0.86, 0, { map: stackTex })
  const fullStack = new THREE.Group()
  const stackPick: THREE.Object3D[] = []
  for (let i = 0; i < 5; i++) {
    const top = i === 4
    const sh = mesh(new THREE.PlaneGeometry(PW, PH), top ? stackTopMat : stackMat, false, true)
    sh.rotation.x = -Math.PI / 2
    sh.rotation.z = top ? 0 : (((i * 37) % 7) - 3) * 0.012
    sh.position.set((((i * 13) % 5) - 2) * 0.12, 0.05 + i * 0.06, (((i * 7) % 5) - 2) * 0.1)
    fullStack.add(sh)
    stackPick.push(sh)
  }
  // 왼쪽 가장자리 스테이플 두 개 — 장은 왼쪽을 등으로 넘어가니, 묶는 것도 그 등에(위 집게는 넘길 때 어긋나 보인다)
  // 맨 위(뽑힌 한 장)까지 꿰어 있어 그보다 살짝 위에 앉는다
  const stapleMat = std('#b9bcc2', 0.28, 1)
  for (const dz of [-PH * 0.3, PH * 0.3]) {
    const st = mesh(new THREE.BoxGeometry(0.09, 0.05, 1.3), stapleMat, false, false)
    st.position.set(-PW / 2 + 0.85, 0.05 + 4 * 0.06 + 0.42, dz)
    fullStack.add(st)
  }
  onDesk(fullStack, STACK.x, STACK.z, STACK.ry)
  for (const o of stackPick) o.userData.action = 'stack'
  const sBlob = blob(blobTex, PW + 8, PH + 8, 0.28)
  sBlob.position.set(STACK.x, DESK_Y + 0.04, STACK.z)
  sBlob.rotation.z = STACK.ry
  root.add(sBlob)

  const surface: Surface = {
    id: 'paper',
    anchor: paperAnchor,
    w: PW,
    h: PH,
    preview: paperPreview,
    previewCanvas: paperCanvas,
    previewTex: paperTex,
    hole: paperHole,
    pickables: [paperPreview, ...feed.children, pen, ...printerApi.pick],
    // 펜은 종이 옆 책상에 놓여 있다 — 다가가도 그대로 보인다
    extras: [],
    tilt: 0.18,
    fill: true,
  }
  const stack: Room['stack'] = {
    pick: stackPick,
    top: stackPick[4],
    canvas: stackCanvas,
    tex: stackTex,
    topMat: stackTopMat,
    tagAt: new THREE.Vector3(STACK.x, DESK_Y + 6, STACK.z),
  }
  return {
    surface,
    printer: printerApi,
    /** 프린터 몸통 묶음 — 출력 중 떨려 움직인다 */
    printerBody: printer,
    stack,
    /** 책상 위 종이 묶음 전부(출력된 장 · 전체 이력서 더미 · 그 접지 그림자) — 페이지로 넘어갈 때 종이 없는 책상을 찍으려고 */
    paperObjects: [paperStack, fullStack, pBlob, sBlob] as THREE.Object3D[],
    photoTint,
    setPaperNight(k: number) {
      nightK = k
      photoTint((paperPreview.material as THREE.MeshStandardMaterial).color)
      paperMat.color.copy(PAPER_DAY).lerp(PAPER_NIGHT, k)
      ;(prBlank.material as THREE.MeshStandardMaterial).color.copy(paperMat.color)
      stackMat.color.copy(paperMat.color)
      // 맨 위 장에 실제 페이지 사진이 앉았으면 그 사진이 이미 낮밤을 담고 있다 — 종이색을 또 곱하지 않는다
      if (stackTopMat.userData.photo) photoTint(stackTopMat.color)
      else stackTopMat.color.set('#f4f1ea').lerp(PAPER_NIGHT, k * 0.85)
    },
  }
}
