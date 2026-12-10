import { GalleryGrid } from '@/components/gallery/GalleryGrid'
import { SCENES_GALLERY } from '@/components/gallery/data'
import { GalleryPageShell } from '@/components/gallery/GalleryPageShell'
import { SITE } from '@content/site'
import { pageMetadata } from '../seo'

export const metadata = pageMetadata({
  title: SITE.pages.scenes.ko,
  description: 'Stills from the DX→AX film: boot, SCENE 01–10, ending.',
  path: '/scenes',
})

// 코르크 보드 — 사진만 꽂힌 판이다. 연락처 꼬리(SiteFooter)는 두지 않는다.
export default function ScenesPage() {
  return (
    <GalleryPageShell title={SITE.gallery.scenes.title} sub={SITE.gallery.scenes.sub}>
      <GalleryGrid cards={SCENES_GALLERY} polaroid />
    </GalleryPageShell>
  )
}
