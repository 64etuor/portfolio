// DB 모델링 씬의 시간표 — 시트 부유 → 열 띠가 테이블로 정규화 → FK 연결 → 26 테이블 정착(≈4s) → 자동 투어.
// 모든 비트(초)와 t → 진행도 변환은 여기에만 둔다.

import { easeInOutCubic, easeOutCubic, loopT, seg } from '../_host/three/helpers'
import { fractHash } from '../_host/random'
import type { DbModel, Strip } from './model'

export const TIMELINE = {
  /** 시트가 어둠에서 떠오른다(시트별 지연 sheetStagger). */
  sheetsIn: [0.05, 0.85],
  sheetStagger: 0.07,
  /** 중복 컬럼 태그. */
  dupIn: [0.55, 1.05],
  dupOut: [1.25, 1.7],
  /** 열 띠 비행: 첫 출발 + 시트별 · 열별 지연 + 해시 흔들림, 비행 시간. */
  flyStart: 1.15,
  flySheet: 0.1,
  flySlot: 0.045,
  flyJitter: 0.08,
  flyDur: 1.0,
  /** 테이블 슬랫이 아래부터 쌓이는 간격과 한 장의 성장 시간. */
  slatStagger: 0.035,
  slatGrow: 0.32,
  /** FK 선이 양 끝 테이블이 다 선 뒤 그려지기까지의 지연과 그리기 시간. */
  relDelay: 0.08,
  relDraw: 0.45,
  /** 히어로 지표 · 도메인 바닥 · 라벨. */
  hero: [2.0, 2.5],
  floor: [2.8, 3.7],
  /** 정착 프레임 — 갤러리 스틸(4.2s)과 reduced-motion 정지 화면. */
  settle: 4.0,
  /** 카메라 진입 돌리. */
  camera: [0, 4.0],
  cameraOrbit: 44,
  /** 자동 투어: 시작, 테이블당 주기, 페이드 인/아웃. */
  tourStart: 3.6,
  tourPeriod: 3.4,
  tourIn: 0.45,
  tourOut: [2.85, 3.3],
  /** FK 선 위 맥동(자식 → 부모) 주기. */
  pulsePeriod: 2.6,
} as const

const T = TIMELINE

/** 시트 i 의 등장(0..1). */
export const sheetIn = (t: number, sheet: number) => easeOutCubic(seg(t, T.sheetsIn[0] + sheet * T.sheetStagger, T.sheetsIn[1] + sheet * T.sheetStagger))

/** 열 띠 비행 시작 시각. */
export const stripStart = (s: Strip, i: number) => T.flyStart + s.sheet * T.flySheet + s.slot * T.flySlot + fractHash(i, 7) * T.flyJitter

/** 열 띠 비행 진행(0 = 시트에 붙음, 1 = 테이블 도착). 이징 전 원값. */
export const stripFlight = (t: number, s: Strip, i: number) => seg(t, stripStart(s, i), stripStart(s, i) + T.flyDur)

/** 테이블별 첫 열 띠 도착 시각 — 그때 테이블이 선다. */
export function tableAppear(m: DbModel): number[] {
  const out = m.tables.map(() => Infinity)
  m.strips.forEach((s, i) => {
    out[s.table] = Math.min(out[s.table], stripStart(s, i) + T.flyDur)
  })
  return out
}

/** 테이블 슬랫 c(아래부터)의 성장(0..1). */
export const slatGrow = (t: number, appear: number, c: number) => easeOutCubic(seg(t, appear + c * T.slatStagger - 0.06, appear + c * T.slatStagger + T.slatGrow))

/** 도착 섬광(0..1, 지수 감쇠). */
export const arrivalFlash = (t: number, appear: number) => (t >= appear ? Math.exp(-(t - appear) * 4.5) : 0)

/** FK 선 그리기 진행(0..1). */
export function relProgress(t: number, appearChild: number, appearParent: number) {
  const a = Math.max(appearChild, appearParent) + T.relDelay
  return easeInOutCubic(seg(t, a, a + T.relDraw))
}

/** 서사 상태(전역 진행도). */
export function phase(t: number) {
  return {
    dup: easeOutCubic(seg(t, T.dupIn[0], T.dupIn[1])) * (1 - easeInOutCubic(seg(t, T.dupOut[0], T.dupOut[1]))),
    hero: easeOutCubic(seg(t, T.hero[0], T.hero[1])),
    floor: easeInOutCubic(seg(t, T.floor[0], T.floor[1])),
    cam: easeInOutCubic(seg(t, T.camera[0], T.camera[1])),
    /** 정착 후 궤도 위상(0 에서 기울기 0 으로 시작). */
    orbit: t > T.camera[1] ? (1 - Math.cos(((t - T.camera[1]) * Math.PI * 2) / T.cameraOrbit)) / 2 : 0,
    orbitSin: t > T.camera[1] ? Math.sin(((t - T.camera[1]) * Math.PI * 2) / (T.cameraOrbit * 0.7)) : 0,
  }
}

/** 자동 투어 — 지금 비추는 투어 칸과 그 세기(0..1). */
export function tour(t: number, length: number) {
  if (t < T.tourStart) return { slot: 0, env: 0 }
  const k = t - T.tourStart
  const slot = Math.floor(k / T.tourPeriod) % length
  const u = loopT(k, T.tourPeriod)
  const env = easeOutCubic(seg(u, 0, T.tourIn)) * (1 - easeInOutCubic(seg(u, T.tourOut[0], T.tourOut[1])))
  return { slot, env }
}

/** FK 선 맥동 머리 위치(0..1 자식→부모, 범위 밖이면 숨김). */
export const pulseHead = (t: number, rel: number) => loopT(t + fractHash(rel, 3) * T.pulsePeriod, T.pulsePeriod) / T.pulsePeriod * 1.6 - 0.3
