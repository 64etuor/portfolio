import { Workspace } from '@/components/workspace/Workspace'
import { SITE } from '@content/site'
import { pageMetadata } from './seo'

export const metadata = pageMetadata({
  title: SITE.metadata.title.ko,
  description: SITE.metadata.description.ko,
  path: '/',
})

// Home = 작업실(workspace). 책상 위 컴퓨터 · 이력서, 벽의 간트 차트 · 코르크 보드 — 메뉴를 고르면 그 물건으로
// 다가가 실제 페이지가 켜진다. 이전 시안(home3d · Spline 랜딩)은 비교용으로 남겨 둔다.
export default function Home() {
  return (
    <>
      <link rel="preload" href="/fonts/lab/playfair-display-latin-600-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      <link rel="preload" href="/fonts/lab/playfair-display-latin-500-italic.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      <link rel="preload" href="/fonts/lab/jetbrains-mono-latin-500-normal.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      <Workspace />
    </>
  )
}
