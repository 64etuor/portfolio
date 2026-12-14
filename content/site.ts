import { copy, type LocalizedString } from '@/i18n/content'

type LocalizedNavItem = {
  href: string
  label: LocalizedString
}

/**
 * Site-wide interface copy. Content modules own factual portfolio data; this
 * catalog owns shared labels and routes so copy never drifts between pages.
 */
export const SITE = {
  metadata: {
    title: copy('박양하 · Portfolio', 'Yangha Park · Portfolio'),
    description: copy('공정 엔지니어링, 데이터 시스템, 로컬-퍼스트 AI 워크플로우.', 'Process engineering, data systems, local-first AI workflows.'),
  },
  pages: {
    scenes: copy('Scenes · 필름 서사 — Lab', 'Scenes · Film Narrative — Lab'),
    skills: copy('Skills · 영역별 작업 — Lab', 'Skills · Work by Area — Lab'),
    resume: copy('박양하 · Résumé', 'Yangha Park · Résumé'),
    projects: copy('Projects · 박양하', 'Projects · Yangha Park'),
  },
  domain: 'yanghapark.com',
  locale: {
    label: copy('언어 선택', 'Choose language'),
    korean: copy('한국어', 'Korean'),
    english: copy('영어', 'English'),
  },
  chrome: {
    home: copy('← Home', '← Home'),
    print: copy('Print', 'Print'),
    open: copy('Open ↗', 'Open ↗'),
    skipToContent: copy('본문으로 건너뛰기', 'Skip to content'),
    newTab: copy('새 탭 ↗', 'Open in new tab ↗'),
  },
  landing: {
    hero: [
      copy('PORTFOLIO', 'PORTFOLIO'),
      copy("It's me.", "It's me."),
      copy('YANGHA PARK', 'YANGHA PARK'),
      copy('Designing an awesome future', 'Designing an awesome future'),
    ] as const,
    /** 첫 화면(커피 오프닝) 동안만 이름 자리에 서는 인사 — 주소 · 인사 · 한 줄. 방이 서면 이름(hero)이 넘겨받는다 */
    welcome: [copy('YANGHAPARK.COM', 'YANGHAPARK.COM'), copy('Welcome.', 'Welcome.'), copy('Make yourself at home.', 'Make yourself at home.')] as const,
    ambientWords: [
      { word: copy('Love', 'Love'), lum: 1 },
      { word: copy('Hope', 'Hope'), lum: 1 },
      { word: copy('Peace', 'Peace'), lum: 0.92 },
      { word: copy('Service', 'Service'), lum: 0.7 },
      { word: copy('Art', 'Art'), lum: 0.6 },
      { word: copy('Music', 'Music'), lum: 0.6 },
      { word: copy('Philosophy', 'Philosophy'), lum: 0.42 },
      { word: copy('Literature', 'Literature'), lum: 0.42 },
      { word: copy('Psychology', 'Psychology'), lum: 0.42 },
      { word: copy('Knowledge', 'Knowledge'), lum: 0.4 },
      { word: copy('Design', 'Design'), lum: 0.36 },
      { word: copy('Technology', 'Technology'), lum: 0.22 },
      { word: copy('Development', 'Development'), lum: 0.22 },
      { word: copy('Management', 'Management'), lum: 0.22 },
      { word: copy('Infrastructure', 'Infrastructure'), lum: 0.22 },
      { word: copy('Data', 'Data'), lum: 0.22 },
      { word: copy('Systems', 'Systems'), lum: 0.22 },
      { word: copy('Manufacturing', 'Manufacturing'), lum: 0.22 },
    ] as const,
    nav: [
      { href: '/film', label: copy('Portfolio', 'Portfolio') },
      { href: '/s/gantt-cpm', label: copy('Projects', 'Projects') },
      { href: '/scenes', label: copy('Scenes', 'Scenes') },
      { href: '/skills', label: copy('Skills', 'Skills') },
      { href: '/resume', label: copy('Resume', 'Résumé') },
    ] as const satisfies readonly LocalizedNavItem[],
    navigation: copy('주요 탐색', 'Primary navigation'),
  },
  gallery: {
    previewUnavailable: copy('미리보기 없음', 'Preview unavailable'),
    openFullscreen: copy('전체화면으로 열기 ↗', 'Open full screen ↗'),
    scenes: {
      title: copy('Scenes · 필름 서사', 'Scenes · Film Narrative'),
      sub: copy('DX→AX 필름, 순서대로.', 'The DX→AX film, in order.'),
      footer: copy('부팅 · SCENE 01–10 · 엔딩', 'Boot · SCENE 01–10 · Ending'),
    },
  },
  footer: {
    eyebrow: copy('Contact', 'Contact'),
    resume: copy('Résumé', 'Résumé'),
    github: copy('GitHub ↗', 'GitHub ↗'),
    blog: copy('Blog ↗', 'Blog ↗'),
    top: copy('↑ Top', '↑ Top'),
    label: copy('연락처', 'Contact'),
  },
  project: {
    indexTitle: copy('기획하고 만든 것들', 'Work I planned and built'),
    keyOutcomes: copy('핵심 성과', 'Key outcomes'),
    workflow: copy('동작 흐름', 'How it works'),
    screens: copy('화면', 'Screens'),
    stack: copy('기술 스택', 'Technology stack'),
    links: copy('링크', 'Links'),
    backToTimeline: copy('↩ 간트로', '↩ Back to timeline'),
    navigation: copy('프로젝트 탐색', 'Project navigation'),
    drawerBack: copy('← 뒤로', '← Back'),
    drawerFullPage: copy('전체 페이지 ↗', 'Full page ↗'),
    drawerClose: copy('닫기', 'Close'),
  },
  scene: {
    interactive: copy('박양하 포트폴리오 씬.', 'Scene from Yangha Park’s portfolio.'),
    loading: copy('불러오는 중', 'Loading'),
    error: copy('씬 오류', 'Scene error'),
    playOnHover: copy('호버 시 재생', 'Play on hover'),
  },
  film: {
    title: copy('박양하 포트폴리오 필름', 'Yangha Park Portfolio Film'),
    previous: copy('이전', 'Previous'),
    play: copy('재생', 'Play'),
    pause: copy('일시정지', 'Pause'),
    skip: copy('← 작업실', '← Desk'),
    soundMute: copy('사운드 끄기 (M)', 'Mute sound (M)'),
    soundUnmute: copy('사운드 켜기 (M)', 'Unmute sound (M)'),
    soundEnable: copy('사운드 켜기 (M)', 'Enable sound (M)'),
  },
} as const
