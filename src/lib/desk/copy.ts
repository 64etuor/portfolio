// 작업실 셸(페이지 위 막대)의 문구 — 페이지 본문이 아니라 틀의 말이라 여기 모은다.
import type { LocalizedString } from '@/i18n/content'

export const DESK_COPY = {
  /** 막대 왼쪽 — 책상으로 돌아가기 */
  back: { ko: '작업실', en: 'Desk' },
  scenesBack: { ko: '씬 목록', en: 'Scenes' },
  backLabel: { ko: '작업실 — 돌아가기', en: 'Desk — go back' },
  /** 첫 화면(커피 오프닝) — 잔이 차는 동안. 뒤의 점 셋은 따로 깜빡인다 */
  brewing: { ko: '커피 내리는 중', en: 'Brewing coffee' },
  /** 칩 위에 둥둥 떠 있는 두 줄 — 잔이 차는 동안의 인사 */
  welcomeDrink: { ko: '웰컴 드링크를 준비해 드릴게요', en: 'Let me make you a welcome drink' },
  welcomeWait: { ko: '잠시만 기다려 주세요', en: 'Just a moment, please' },
  /** 스킬 상세에서 핵심 역량 목록으로 */
  skillsBack: { ko: '이전', en: 'Back' },
  /** 다른 페이지 위 막대 — 작업실 턴테이블에서 튼 음악이 흐르는 동안 */
  musicStop: { ko: '음악 끄기', en: 'Stop music' },
  muteBgm: { ko: '배경음악 음소거', en: 'Mute background music' },
  unmuteBgm: { ko: '배경음악 음소거 해제', en: 'Unmute background music' },
  /** 다른 물건으로 바로 가기 */
  /** 테마 단추 — 누르면 갈 쪽을 보인다(지금이 낮이면 「밤으로」). 한국어 화면엔 한국어로만, 영어 화면엔 영어로만 */
  toDark: { ko: '밤으로', en: 'Night' },
  toLight: { ko: '낮으로', en: 'Day' },
  /** 3D 프린터와 도면 카탈로그 */
  mumu: { ko: '무무 덱(가제)', en: 'MUMU Deck (working title)' },
  organizer: { ko: '데스크 정리대', en: 'Desk Organizer' },
  catalog: { ko: '도면 카탈로그', en: 'Drawing catalog' },
  printing: { ko: '3D 프린팅', en: '3D Printing' },
  /** 수납장 위 전화기 — 이름표 · 연락 카드 */
  phoneTag: { ko: '메일 보내기', en: 'Send an email' },
  contactTitle: { ko: '편하게 연락 주세요', en: 'Get in touch' },
  contactWrite: { ko: '메일 쓰기', en: 'Write an email' },
  contactCopy: { ko: '주소 복사', en: 'Copy address' },
  contactCopied: { ko: '복사했어요', en: 'Copied' },
  contactClose: { ko: '닫기', en: 'Close' },
  /** 메일 쓰기의 제목 — 받은 편지함에서 포트폴리오로 온 것을 알아보게 */
  contactSubject: { ko: '포트폴리오를 보고 연락드립니다', en: 'Hello from your portfolio' },
  /** 물건 위 이름표(호버) — 메뉴 단추 · 위 막대는 영어 그대로 두고, 이름표만 지금 언어로 */
  tagComputer: { ko: '포트폴리오', en: 'Portfolio' },
  tagPoster: { ko: '프로젝트', en: 'Projects' },
  tagBoard: { ko: '장면', en: 'Scenes' },
  tagClipboard: { ko: '역량', en: 'Skills' },
  tagPaper: { ko: '이력서', en: 'Résumé' },
  /** 수납장 위 명함 꽂이 — 이름표 · 명함 */
  cardTag: { ko: '명함 받기', en: 'Take a card' },
  cardLabel: { ko: '명함', en: 'Business card' },
  cardBack: { ko: '뒷면 보기', en: 'Show back' },
  cardFront: { ko: '앞면 보기', en: 'Show front' },
  cardRole: { ko: '생산운영 PM · 공정기술 · 데이터/AI 시스템', en: 'Operations PM · Process Eng. · Data & AI' },
  cardMotifs: {
    ko: '생산관리 · 공정기술 · 소프트웨어 개발 · 데이터 · AI 자동화',
    en: 'Production · Process Eng. · Software · Data · AI Automation',
  },
  cardSave: { ko: '연락처 저장', en: 'Save contact' },
  /** 게양대 이름표 — 누르면 바뀔 언어를 지금 화면의 말로 */
  flagTo: { ko: '영어로 보기', en: 'View in Korean' },
  /** 스크린 리더 · 툴팁 — 풀어서 */
  toDarkLabel: { ko: '밤으로 전환', en: 'Switch to night' },
  toLightLabel: { ko: '낮으로 전환', en: 'Switch to day' },
  /** 종이 묶음(이력서) 넘기기 */
} satisfies Record<string, LocalizedString>
