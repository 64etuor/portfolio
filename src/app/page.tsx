import { TravelPoem } from './TravelPoem'
import { Workspace } from '@/components/workspace/Workspace'
import { SITE } from '@content/site'
import { pageMetadata } from './seo'
import { OPENING_BOOT_SCRIPT } from '@/lib/desk/opening'

export const metadata = pageMetadata({
  title: SITE.metadata.title.ko,
  description: SITE.metadata.description.ko,
  path: '/',
})

// Home = 작업실(workspace). 책상 위 컴퓨터 · 이력서, 벽의 간트 차트 · 코르크 보드 — 메뉴를 고르면 그 물건으로
// 다가가 실제 페이지가 켜진다.
export default function Home() {
  return (
    <>
      <link rel="preload" href="/fonts/lab/playfair-display-latin-600-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      <link rel="preload" href="/fonts/lab/playfair-display-latin-500-italic.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      <link rel="preload" href="/fonts/lab/jetbrains-mono-latin-500-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      {/* 첫 화면(커피 오프닝)의 그림을 이 화면의 칸 · 낮밤으로 먼저 받고, 김 영상을 그 <video> 가 생기는 즉시 건다 */}
      <script dangerouslySetInnerHTML={{ __html: OPENING_BOOT_SCRIPT }} />
      <Workspace>
        <TravelPoem />
      </Workspace>
    </>
  )
}
