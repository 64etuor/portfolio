import { resolve } from 'node:path'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // 시안은 public/lab 의 self-contained HTML 로 그대로 서빙(하이브리드 임베드).
  // distDir 을 env 로 덮어쓸 수 있게 해, dev 서버(.next)를 깨지 않고 별도 폴더로
  // build 검증할 수 있다. 예: NEXT_DIST_DIR=.next-verify next build
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  // Project screenshots go through next/image — serve AVIF first, WebP fallback.
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 31536000,
    qualities: [70, 75],
    // 3840 is unused by these layouts and only adds optimizer variants.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
  },
  typescript: { ignoreBuildErrors: false },
  // 32개 포팅 씬은 의도적 명령형 스타일(raw JSX 따옴표·react-compiler 힌트 등)이라
  // 기존 lint 위반이 다수 — 배포(build)를 막지 않게 빌드 중 lint 게이트는 끈다.
  // lint 는 `npm run lint`/CI 의 별도(비차단) 단계로만 돌린다. tsc(타입)는 계속 차단 게이트.
  eslint: { ignoreDuringBuilds: true },
  // React Compiler — 셸/오케스트레이션(Film 비트 전환·갤러리 그리드·테마 스위칭)의
  // 리렌더를 자동 메모이즈. 32개 포팅 씬 컴포넌트의 useMemo/useCallback 수작업 제거(DX).
  // 캔버스 rAF 루프는 effect/ref 안이라 컴파일러가 bail-out → 안전. Babel 패스가 추가돼
  // build 가 느려지는 비용이 있음. (Next 16 승격 시 experimental → 최상위로 이동)
  // (experimental.inlineCss was measured and rejected: it also embeds the CSS in
  // every RSC prefetch payload — 4KB → 26KB each — and mobile FCP got worse.)
  experimental: {
    reactCompiler: true,
    optimizePackageImports: ['usehooks-ts'],
  },
  // The film clock drives an imperative rAF loop; StrictMode's dev-only double
  // invocation spins up a second loop and races the scene timeline (prod, which
  // never double-invokes, is unaffected). Disable so dev matches prod timing.
  reactStrictMode: false,

  // webpack 빌드 캐시(.next/cache — Vercel 은 배포 사이에 되살린다)는 postcss.config.mjs 를 보지 않는다.
  // 그대로면 PostCSS 설정을 바꿔도 손대지 않은 CSS 는 옛 처리 결과로 나간다 — 의존 파일로 걸어 둔다.
  webpack(config, { dev, isServer }) {
    if (!dev && !isServer) {
      // 여러 경로에 중복되는 화면 코드와 문구만 공유한다. 함께 쓰는 경로별로 청크를 나눈다.
      const uiModules = [
        /[\\/]src[\\/]scenes[\\/]_host[\\/]host\.module\.css$/,
        /[\\/]node_modules[\\/]react-error-boundary[\\/]/,
        /[\\/]src[\\/](?:lib|components|i18n)[\\/]/,
        /[\\/]content[\\/]coverLetter\.ts$/,
        /[\\/]src[\\/]scenes[\\/](?:loaders|_host[\\/](?:fonts|raf|math|palette|random|color|SceneHost|useSceneCanvas|sceneClock|useSceneReady))\.tsx?$/,
      ]
      config.optimization.splitChunks.cacheGroups.sharedUi = {
        test: ({ resource }: { resource?: string }) => !!resource && uiModules.some((pattern) => pattern.test(resource)),
        chunks: 'all',
        minChunks: 2,
        enforce: true,
        reuseExistingChunk: true,
      }
      // 카탈로그와 장면에 중복된 Three.js 부가 모듈만 함께 사용하는 경로별로 공유한다.
      config.optimization.splitChunks.cacheGroups.threeAddons = {
        test: /[\\/]node_modules[\\/]three[\\/]examples[\\/]jsm[\\/]/,
        chunks: 'async',
        minChunks: 2,
        priority: 30,
        enforce: true,
        reuseExistingChunk: true,
      }
      // 장면마다 복제되던 환경맵 캐시를 해당 장면들이 공유하는 비동기 청크로 분리한다.
      config.optimization.splitChunks.cacheGroups.sceneEnvironment = {
        test: /[\\/]src[\\/]scenes[\\/]_host[\\/]three[\\/]env\.ts$/,
        chunks: 'async',
        minChunks: 2,
        enforce: true,
        reuseExistingChunk: true,
      }
    }
    if (config.cache && typeof config.cache === 'object') {
      config.cache.buildDependencies = { ...config.cache.buildDependencies, postcss: [resolve('postcss.config.mjs')] }
    }
    return config
  },

  // 은퇴한 레거시 씬 / three.js 후보(x-*) 슬러그 → 승격된 씬 슬러그. 구 링크·북마크 보존.
  // /lab/<key>.html 은 x-* 씬과 은퇴 씬 모두 정적 HTML 이 없으므로 단독 라우트로 보낸다.
  async redirects() {
    const retired: Record<string, string> = {
      'radar-sonar': 'work-radar',
      graphrag: 'kip-evidence',
      'mes-console': 'mes-line',
      'digital-twin': 'smart-factory',
      'sonar-waterfall': 'weld-doe',
      'cmm-metrology': 'vision-inspection',
      oscilloscope: 'vision-inspection',
      'ai-latent': 'sn-trace',
      'weld-thermal': 'weld-doe',
      'gcode-printer': 'line-balance',
      'ide-coding': 'mes-line',
      'pid-scheme': 'db-model',
      // 2D 씬 → three.js 재제작
      'instrument-rack': 'cost',
      'scada-hmi': 'scm',
      'robot-pendant': 'robot-teaching',
      'db-architecture': 'db-model',
      'pipeline-dag': 'notion-os',
      'agent-governance': 'boule',
    }
    const promoted: Record<string, string> = {
      'x-work-radar-rails': 'work-radar',
      'x-kip-evidence': 'kip-evidence',
      'x-mes-line': 'mes-line',
      'x-smart-factory': 'smart-factory',
      'x-weld-doe': 'weld-doe',
      'x-vision-reverse': 'vision-inspection',
      'x-sn-trace': 'sn-trace',
      'x-excel-to-db': 'excel-to-db',
      'x-lob-balance': 'line-balance',
      'x-mrp': 'mrp',
      'x-devops': 'devops',
      'x-cost': 'cost',
      'x-scm': 'scm',
      'x-robot-teach': 'robot-teaching',
      'x-db-model': 'db-model',
      'x-notion-os': 'notion-os',
      'x-decision-os': 'decision-os',
      'x-boule': 'boule',
      'x-hw-design': 'hardware-design',
    }
    const all = { ...retired, ...promoted }
    return [
      ...Object.entries(all).map(([from, to]) => ({ source: `/s/${from}`, destination: `/s/${to}`, permanent: true })),
      ...Object.entries(all).map(([from, to]) => ({ source: `/lab/${from}.html`, destination: `/s/${to}`, permanent: true })),
      { source: '/candidates', destination: '/scenes', permanent: true },
      // 관점 묶음(/c/…)은 걷어냈다 — 장면 보드로
      { source: '/c/:comp*', destination: '/scenes', permanent: true },
      // 이전 스킬 링크를 현재 해당 역량이 있는 영역으로 연결한다.
      { source: '/skills/pkm', destination: '/skills/ai', permanent: true },
      { source: '/skills/systems', destination: '/skills/dev', permanent: true },
      { source: '/skills/design', destination: '/skills/process', permanent: true },
      { source: '/skills/quality', destination: '/skills/manufacturing', permanent: true },
      { source: '/skills/pm', destination: '/skills/ops', permanent: true },
      { source: '/skills/:area(planning|smart-factory)', destination: '/skills/manufacturing', permanent: true },
    ]
  },

  async headers() {
    const isDev = process.env.NODE_ENV !== 'production'
    // CSP notes:
    //   script-src: 'unsafe-inline' kept — scenes use dangerouslySetInnerHTML +
    //     inline <script> blocks.
    //     esm.sh / cdn.jsdelivr.net serve Three.js / D3 in lab HTML pages.
    //     Vercel Speed Insights injects an inline script bootstrapper.
    //   style-src: 'unsafe-inline' kept — scenes apply styles via style props /
    //     dangerouslySetInnerHTML.
    //   font-src: data: covers base64-embedded font faces; cdn.jsdelivr.net
    //     serves Pretendard variable font across all lab pages.
    //   img-src: blob: for canvas.toBlob() snapshots; data: for inline SVG/PNG.
    //   connect-src: *.vercel-insights.com for Speed Insights beacon.
    //   worker-src: blob: kept for blob:-URL workers.
    //   frame-src: self(TV · 장면 iframe) + 작업실 스크래치 노트가 띄우는 만든 사이트.
    //   frame-ancestors: SAMEORIGIN (mirrors X-Frame-Options below).
    const csp = [
      "default-src 'self'",
      // 'unsafe-eval'(dev 전용): Next dev 의 Fast Refresh(react-refresh)가 eval 을 써서, 없으면 dev 페이지가 통째로 깨진다.
      //   프로덕션 빌드는 eval 을 쓰지 않으므로 prod CSP 에서는 제외(엄격 유지).
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://esm.sh https://cdn.jsdelivr.net https://*.vercel-insights.com https://va.vercel-scripts.com https://www.googletagmanager.com`,
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data: https://cdn.jsdelivr.net",
      "img-src 'self' data: blob: https://*.google-analytics.com https://*.googletagmanager.com",
      "media-src 'self' data: blob:", // 일부 씬이 data:video/mp4 를 인라인 임베드
      "connect-src 'self' https://*.vercel-insights.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
      // 스크래치 노트의 옆 화면이 띄우는 만든 사이트들(src/lib/desk/sites.ts 와 같게 — sites.test.ts 가 맞춰 본다)
      "frame-src 'self' https://realish.vercel.app",
      "frame-ancestors 'self'",
      "worker-src 'self' blob:",
    ].join('; ')

    // public/ assets are not content-hashed, so they can't be `immutable` the way
    // /_next/static is — but fonts/brand/screenshots only change on deploy. A day of fresh
    // cache plus a week of stale-while-revalidate removes repeat-visit refetches.
    const assetCache = { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }

    return [
      { source: '/fonts/:path*', headers: [assetCache] },
      { source: '/brand/:path*', headers: [assetCache] },
      { source: '/lab/assets/:path*', headers: [assetCache] },
      // two segments = public/projects/<slug>/<file> screenshots; /projects/<slug> pages have one.
      { source: '/projects/:slug/:file', headers: [assetCache] },
      { source: '/:file(favicon.ico|favicon.svg|icons.svg|apple-touch-icon.png|icon-192.png|icon-512.png|site.webmanifest)', headers: [assetCache] },
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          { key: 'Content-Security-Policy', value: csp },
        ],
      },
    ]
  },
}

export default nextConfig
