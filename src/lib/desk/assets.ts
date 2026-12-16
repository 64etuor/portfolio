// 미리 찍어 둔 사진의 장부(assets.json)를 화면에서 읽는 쪽 — ?v= 캐시 무효화 값만 쓴다.
// 장부는 scripts/capture-*.ts 가 쓰고 scripts/check-assets.ts 가 검사한다(scripts/lib/assets.ts).

import manifest from './assets.json'

export interface AssetManifest {
  opening?: { src: string; files: Record<string, string> }
  /** 장면 key → 찍을 때의 장면 소스 해시 + 언어별 사진 해시 */
  stills: Record<string, { src: string; ko: string; en: string }>
  /** "<id>.<theme>.<locale>" → 고화질 사진 해시(저화질도 같은 값으로 무효화) */
  previews: Record<string, string>
}

const ASSETS = manifest as AssetManifest

/** 장부에 없으면(아직 안 찍음) 0 — 그래도 주소는 유효하다 */
export const stillVersion = (key: string, locale: 'ko' | 'en') => ASSETS.stills[key]?.[locale] ?? '0'
export const previewVersion = (shot: string) => ASSETS.previews[shot] ?? '0'
export const openingVersion = (theme: string, bucket: string) => ASSETS.opening?.files[`${theme}.${bucket}.plate.webp`] ?? '0'
