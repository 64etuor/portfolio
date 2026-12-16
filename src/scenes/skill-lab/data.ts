// 장면 공통 재질과 렌즈 설정. 위치는 모델 중심 기준이다.
import type { LabId } from './copy'
export const BG = '#030609'
export const mint = 0x3dfadb,
  amber = 0xffb44a,
  blue = 0x52aeff,
  red = 0xff5544,
  ink = 0x101b27,
  steel = 0x71869a
export type Point = [number, number, number]
export interface Lens {
  yaw: number
  pitch: number
  distance: number
  height?: number
}
export const lenses: Record<LabId, Lens> = {
  architecture: { yaw: 0.46, pitch: 0.38, distance: 13, height: 1.63 },
  frontend: { yaw: -0.17, pitch: 0.16, distance: 13.4, height: 1.55 },
  'field-app': { yaw: -0.26, pitch: 0.25, distance: 13.55, height: 1.64 },
  'machine-learning': { yaw: -0.31, pitch: 0.68, distance: 13.25, height: 1.02 },
  'hypothesis-test': { yaw: -0.33, pitch: 0.41, distance: 13.24, height: 1.26 },
  cohorts: { yaw: 0.08, pitch: 0.94, distance: 14.3, height: 0.72 },
  'search-ranking': { yaw: -0.24, pitch: 0.55, distance: 12.56, height: 0.56 },
  maintenance: { yaw: 0.54, pitch: 0.35, distance: 13.8, height: 1.36 },
  'team-allocation': { yaw: 0.17, pitch: 0.31, distance: 14.2, height: 1.35 },
  capability: { yaw: -0.32, pitch: 0.43, distance: 13.5, height: 0.62 },
  schedule: { yaw: -0.2, pitch: 0.88, distance: 14.4, height: 0.1 },
  fixture: { yaw: 0.5, pitch: 0.57, distance: 12.6 },
  'process-risk': { yaw: -0.37, pitch: 0.54, distance: 11 },
  'spatial-ui': { yaw: 0.55, pitch: 0.34, distance: 12.4 },
  'desktop-app': { yaw: -0.12, pitch: 0.23, distance: 12.8 },
  'data-validation': { yaw: 0.26, pitch: 0.5, distance: 12.5, height: 0.51 },
  'api-flow': { yaw: 0.02, pitch: 0.11, distance: 13.7, height: 1.72 },
  'cloud-layout': { yaw: -0.38, pitch: 0.56, distance: 13, height: 0.59 },
  'infra-code': { yaw: 0.26, pitch: 0.39, distance: 13.3, height: 1.46 },
  failover: { yaw: -0.24, pitch: 0.54, distance: 13.6, height: 0.68 },
  observability: { yaw: -0.36, pitch: 0.39, distance: 13 },
  'av-sync': { yaw: 0.19, pitch: 0.5, distance: 12.9 },
  'quality-audit': { yaw: 0.16, pitch: 0.8, distance: 13.6, height: 0.1 },
  requirements: { yaw: 0.12, pitch: 0.19, distance: 13.7, height: 1.38 },
}
