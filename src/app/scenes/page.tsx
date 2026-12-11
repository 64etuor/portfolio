import { GalleryGrid } from '@/components/gallery/GalleryGrid'
import { SCENES_GALLERY } from '@/components/gallery/data'
import { CorkBoardPage } from '@/components/gallery/CorkBoard'
import { SITE } from '@content/site'
import { pageMetadata } from '../seo'

export const metadata = pageMetadata({
  title: SITE.pages.scenes.ko,
  description: 'Stills from the DX→AX film: boot, SCENE 01–10, ending.',
  path: '/scenes',
})

// 코르크 보드 — 작업실 벽의 보드와 같은 자리에 같은 종이가 꽂힌 판(boardArt). 좁은 화면에선 사진 줄.
export default function ScenesPage() {
  return <CorkBoardPage title={SITE.gallery.scenes.title} sub={SITE.gallery.scenes.sub} cards={SCENES_GALLERY} narrow={<GalleryGrid cards={SCENES_GALLERY} polaroid />} />
}
