import Script from 'next/script'
import { GOOGLE_ANALYTICS_SCRIPT } from '@/lib/google-analytics'
import type { Metadata } from 'next'
// Self-hosted web fonts — single source of truth in ./fonts (must load before globals).
import './fonts'
import './reset.css' // 기본값 고르기(옛 Tailwind preflight) · 층 순서 — 다른 CSS 보다 먼저
import './globals.css'
import './tokens.css' // 만들어진 파일 — src/lib/design/tokens.ts
import './cinematic.css' // 랜딩/필름/전환 (globals 에서 분리)
// 낮 · 밤 규칙(화면 속 글자색 · 전환 · 바탕) — 값은 위 tokens.css
import './desk-theme.css'
// resume.css 는 /resume 세그먼트(app/resume/layout.tsx)에서만 로드 — 글로벌 페이로드 축소
import { DeskShell } from '@/components/desk/DeskShell'
import { LocaleProvider } from '@/components/LocaleProvider'
import { SkipToContent } from '@/components/SkipToContent'
import { PROFILE } from '@content/index'
import { SITE } from '@content/site'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { Analytics } from '@vercel/analytics/next'
import { TV_EMBED_BOOT_SCRIPT } from '@/lib/tv-embed'
import { THEME_BOOT_SCRIPT } from '@/lib/desk/theme-boot'

export const metadata: Metadata = {
  metadataBase: new URL('https://yanghapark.com'),
  title: SITE.metadata.title.ko,
  description: SITE.metadata.description.ko,
  openGraph: {
    type: 'website',
    title: SITE.metadata.title.ko,
    description: SITE.metadata.description.ko,
    url: 'https://yanghapark.com',
    siteName: SITE.metadata.title.ko,
    locale: 'ko_KR',
    images: ['/opengraph-image'],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE.metadata.title.ko,
    description: SITE.metadata.description.ko,
    images: ['/opengraph-image'],
  },
  icons: {
    icon: [
      { url: '/favicon.ico?v=dp1', sizes: 'any' },
      { url: '/favicon.svg?v=dp1', type: 'image/svg+xml' },
      { url: '/favicon-32x32.png?v=dp1', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png?v=dp1', sizes: '16x16', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png?v=dp1', sizes: '180x180', type: 'image/png' }],
  },
  manifest: '/site.webmanifest?v=dp1',
}

const ON_VERCEL = Boolean(process.env.VERCEL)

const personJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: PROFILE.identity.name,
  alternateName: PROFILE.identity.nameEn,
  jobTitle: PROFILE.identity.title,
  description: PROFILE.identity.tagline,
  url: PROFILE.contact.url,
  sameAs: [PROFILE.contact.github, PROFILE.contact.githubPage],
}

// JSON.stringify does not HTML-escape: a `</script>` (or `<!--`) inside any string
// value would break out of the <script> element. Escape the HTML-significant
// characters and the JS line separators as \uXXXX — identical parsed JSON.
const JSON_LD_ESCAPES: Record<string, string> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
}
function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (ch) => JSON_LD_ESCAPES[ch])
}

// Skip-link styles: visually-hidden until focused, then revealed top-left above
// all chrome. Scoped inline so globals.css is untouched (server component — CSS
// :focus, not JS handlers). Keep this CSS as a single source for the .skip-link.
const skipLinkCss = `
.skip-link{position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;z-index:1000;padding:10px 16px;background:#050505;color:#fff;border:1px solid #fff;border-radius:4px;text-decoration:none;}
html[data-embed='tv'] [data-tv-hide]{display:none!important}
html[data-embed='tv'] [data-tv-fill]{height:100dvh!important}
html[data-embed='tv']{scrollbar-width:none}html[data-embed='tv']::-webkit-scrollbar{display:none}
.skip-link:focus{left:12px;top:12px;width:auto;height:auto;overflow:visible;}
`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: 테마 부트 스크립트가 하이드레이션 전에 html[data-theme] 를 쓴다
    <html lang="ko" suppressHydrationWarning>
      <body>
        {/* 낮 · 밤(사이트 전체 한 값) · 작업실 안에 띄운 페이지 표시 — 첫 페인트 전에 */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: TV_EMBED_BOOT_SCRIPT }} />
        <style dangerouslySetInnerHTML={{ __html: skipLinkCss }} />
        <LocaleProvider>
          <SkipToContent />
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(personJsonLd) }} />
          {/* 모든 페이지는 작업실의 물건 하나를 가까이 든 모습 — 위 막대 · 바탕 · 재질(#main 포함)은 DeskShell 이 그린다.
              페이지가 각자 <main> 을 가지므로 건너뛰기 목적지 #main 은 <div> 다. */}
          <DeskShell>{children}</DeskShell>
          {/* The beacons' /_vercel/* scripts only exist on Vercel's edge; anywhere else
              (local `next start`, self-hosting) they 404 and log console errors. */}
          {ON_VERCEL && <SpeedInsights />}
          {ON_VERCEL && <Analytics />}
        </LocaleProvider>
        <Script id="google-analytics" strategy="afterInteractive">
          {GOOGLE_ANALYTICS_SCRIPT}
        </Script>
      </body>
    </html>
  )
}
