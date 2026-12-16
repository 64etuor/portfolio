// 갤러리 정본 데이터 — /scenes(필름 서사) + /skills(영역별 역량) 카드. KO/EN 병기.
// file = 씬 basename(catalog key 와 동일).

import { SCENE_CATALOG } from '@/scenes/catalog'
import { copy, type LocalizedString } from '@/i18n/content'

// file = catalog key — 오타/구식 키는 컴파일 실패.
type SceneFileKey = (typeof SCENE_CATALOG)[number]['key']

export interface GalleryCard {
  file: SceneFileKey
  title: LocalizedString
  tag: LocalizedString
  desc: LocalizedString
}

export type SkillAreaKey = 'dev' | 'data' | 'ai' | 'infra' | 'process' | 'manufacturing' | 'ops'

interface SkillArea {
  key: SkillAreaKey
  label: LocalizedString
  blurb: LocalizedString
  tools: string
  examples: { href: string; title: LocalizedString }[]
  practice?: LocalizedString
  cards: GalleryCard[]
}

const card = (file: SceneFileKey, titleKo: string, titleEn: string, tagKo: string, tagEn: string, descKo: string, descEn: string): GalleryCard => ({
  file,
  title: copy(titleKo, titleEn),
  tag: copy(tagKo, tagEn),
  desc: copy(descKo, descEn),
})

// scenes.html — 부팅 + SCENE 01–10 + 엔딩, 서사 순서대로 (12장).
export const SCENES_GALLERY: GalleryCard[] = [
  card('05-bios-boot', '콜드 오픈 · 시스템 부팅', 'Cold Open · System Boot', 'Boot', 'Boot', 'POST → SYSTEM READY.', 'POST → SYSTEM READY.'),
  card('42-era-shift', 'SCENE 01 · 시대 — THE ACCELERATION', 'SCENE 01 · Era — THE ACCELERATION', 'Scene 01', 'Scene 01', '가속하는 시대.', 'An accelerating era.'),
  card(
    '33-ax-era',
    'SCENE 02 · 선언 — AX ERA',
    'SCENE 02 · Declaration — AX ERA',
    'Scene 02',
    'Scene 02',
    'DX 다음은 AX. 데이터와 지식이 경쟁력이 된다.',
    'After DX comes AX. Data and knowledge become the edge.',
  ),
  card(
    '28-gap-reality',
    'SCENE 03 · 현실 — THE DIVERGENCE',
    'SCENE 03 · Reality — THE DIVERGENCE',
    'Scene 03',
    'Scene 03',
    '기대와 성과가 갈라진다.',
    'Expectations and outcomes split apart.',
  ),
  card(
    '29-lost-in-translation',
    'SCENE 04 · 소통 — LOST IN TRANSLATION',
    'SCENE 04 · Communication — LOST IN TRANSLATION',
    'Scene 04',
    'Scene 04',
    '현장과 기술 사이에서 말이 새어 나간다.',
    'Meaning leaks between the floor and the tech.',
  ),
  card(
    '41-perspectives',
    'SCENE 05 · 관점 — PERSPECTIVES',
    'SCENE 05 · Perspective — PERSPECTIVES',
    'Scene 05',
    'Scene 05',
    '현장과 시스템, 두 관점.',
    'The shop floor and the system, side by side.',
  ),
  card(
    '30-collision',
    'SCENE 06 · 충돌 — LEXICAL COLLISION',
    'SCENE 06 · Collision — LEXICAL COLLISION',
    'Scene 06',
    'Scene 06',
    '언어가 부딪히고 요구사항이 찢긴다.',
    'Languages collide. Requirements tear.',
  ),
  card(
    '31-cost-cascade',
    'SCENE 07 · 비용 — COST CASCADE',
    'SCENE 07 · Cost — COST CASCADE',
    'Scene 07',
    'Scene 07',
    '어긋남 하나가 세 갈래 비용으로 번진다.',
    'One misalignment spreads into three costs.',
  ),
  card(
    '32-the-connector',
    'SCENE 08 · 연결 — THE CONNECTOR',
    'SCENE 08 · Connection — THE CONNECTOR',
    'Scene 08',
    'Scene 08',
    '현장과 기술을 잇는 사람.',
    'The person between the shop floor and technology.',
  ),
  card(
    '36-bridge-experts',
    'SCENE 09 · 해결 — THE BRIDGE',
    'SCENE 09 · Solution — THE BRIDGE',
    'Scene 09',
    'Scene 09',
    '제조와 디지털을 양쪽으로 잇는다.',
    'Manufacturing and digital, joined both ways.',
  ),
  card(
    '37-cross-domain',
    'SCENE 10 · 핵심 — CROSS-DOMAIN',
    'SCENE 10 · Core — CROSS-DOMAIN',
    'Scene 10',
    'Scene 10',
    '영역이 겹치는 곳에서 경쟁력이 나온다.',
    'The edge is where domains overlap.',
  ),
  card('38-ending-catchphrase', '엔딩 · 미래를 만드는 사람', 'Ending · The Makers', 'Ending', 'Ending', '"미래를 만드는 사람."', '“The people who make the future.”'),
]

// 각 역량을 전용 장면 한 개에 연결한다. 실제 사례 링크는 영역별 examples에 둔다.
export const SKILL_AREAS: SkillArea[] = [
  {
    key: 'dev',
    label: copy('소프트웨어 개발', 'Software development'),
    blurb: copy('시스템 설계 · 웹 · 데스크톱 · 3D 인터랙션', 'Architecture, web, desktop and interactive 3D'),
    tools: 'TypeScript · React · Python · Three.js',
    examples: [
      { href: '/', title: copy('3D 포트폴리오', '3D portfolio') },
      { href: '/projects/kiosk-app', title: copy('키오스크 앱', 'Kiosk app') },
      { href: '/projects/mes-console', title: copy('제조 실행 시스템', 'Manufacturing execution system') },
    ],
    cards: [
      card(
        'x-mes-line',
        '시스템 구조 및 인터페이스 설계',
        'System and interface design',
        'API',
        'API',
        '설비와 사용자 화면, 서버의 역할을 나누고 데이터 교환 방식과 API를 정의합니다.',
        'Define responsibilities, data flows and APIs across equipment, user interfaces and servers.',
      ),
      card(
        'x-lab-api-flow',
        '백엔드 및 설비 연동 개발',
        'Backend and equipment integration',
        'Python',
        'Python',
        'FastAPI와 Django로 업무 API를 개발하고 OPC UA로 설비 데이터를 수집합니다.',
        'Build APIs with FastAPI and Django and collect machine data over OPC UA.',
      ),
      card(
        'x-lab-desktop-app',
        '웹 및 데스크톱 앱 개발',
        'Web and desktop development',
        'React · Electron',
        'React · Electron',
        'React와 TypeScript로 입력·조회 화면을 만들고 Electron으로 데스크톱 앱을 개발합니다.',
        'Build data entry and search interfaces with React and TypeScript and desktop apps with Electron.',
      ),
      card(
        'x-lab-spatial-ui',
        '인터랙티브 웹 및 3D 그래픽 개발',
        'Interactive web and 3D graphics',
        'Next.js · Three.js · WebGL',
        'Next.js · Three.js · WebGL',
        '이 포트폴리오의 3D 작업실을 직접 만들고, 사용자가 책상 위 물건을 선택하면 시점과 화면이 함께 전환되도록 구현했습니다.',
        'I built this portfolio’s 3D workspace and coordinated camera movement with page transitions when visitors select objects on the desk.',
      ),
      card(
        'x-lab-av-sync',
        '애니메이션 및 오디오 동기화',
        'Animation and audio synchronization',
        'Canvas · Web Audio',
        'Canvas · Web Audio',
        '재생 시점에 맞춰 캔버스 애니메이션과 효과음을 제어하고, 장면을 건너뛰거나 다시 재생할 때 화면과 소리를 동기화합니다.',
        'Coordinate canvas animation and sound effects on a shared timeline and keep them in sync when viewers skip or replay scenes.',
      ),
    ],
  },
  {
    key: 'data',
    label: copy('데이터 엔지니어링 · 분석', 'Data engineering & analytics'),
    blurb: copy('수집 · 모델링 · 통계 분석 · 시각화', 'Collection, modeling, statistics and visualization'),
    tools: 'Python · SQL · Power BI',
    examples: [
      { href: '/projects/process-data', title: copy('공정 데이터 관리', 'Process data management') },
      { href: '/projects/dv-data', title: copy('설계 검증 데이터 분석', 'Design validation analytics') },
    ],
    practice: copy(
      'SQL과 Pandas로 데이터 분포와 코호트별 리텐션을 분석하고 Tableau로 시각화했습니다. 통계적 가설 검정과 머신러닝 모델 성능 비교도 실습했습니다.',
      'Coursework included exploratory analysis and cohort retention with SQL and Pandas, hypothesis testing, machine learning model comparison and visualization with Tableau.',
    ),
    cards: [
      card(
        'x-lab-data-validation',
        '데이터 수집 및 정제',
        'Data collection and cleaning',
        'Python · SQL',
        'Python · SQL',
        '여러 현장의 생산·검사 기록을 수집하고 일련번호 중복, 누락, 공정 순서 오류를 검증합니다.',
        'Collect production and inspection records across sites and check for duplicate serial numbers, missing records and out-of-sequence steps.',
      ),
      card(
        'x-db-model',
        '관계형 데이터 모델링',
        'Relational data modeling',
        'ERD',
        'ERD',
        '업무 규칙에 따라 테이블과 키를 정의하고 관계를 정규화해 데이터 중복을 줄입니다.',
        'Translate business rules into tables and keys and normalize relationships to limit duplication.',
      ),
      card(
        'x-lab-capability',
        '통계 분석 및 공정능력 평가',
        'Statistical analysis and process capability',
        'Cpk',
        'Cpk',
        '측정값의 분포와 규격 한계를 비교해 공정능력지수를 산출하고 품질 편차를 분석합니다.',
        'Compare measurements with specification limits, calculate capability indices and analyze variation.',
      ),
      card(
        'x-excel-to-db',
        '데이터 통합 및 시각화',
        'Data integration and visualization',
        'SQL · Power BI',
        'SQL · Power BI',
        '생산·불량 데이터를 정제해 데이터베이스에 통합하고 주요 지표를 대시보드로 제공합니다.',
        'Clean and consolidate production and defect data and build dashboards for key metrics.',
      ),
    ],
  },
  {
    key: 'ai',
    label: copy('AI · 자동화', 'AI & automation'),
    blurb: copy('에이전트 · 업무 자동화 · 지식 검색', 'AI agents, workflow automation and retrieval'),
    tools: 'LLM · MCP · RPA · RAG',
    examples: [
      { href: '/projects/work-radar', title: copy('업무 자동화', 'Workflow automation') },
      { href: '/projects/kip', title: copy('사내 문서 검색', 'Document search') },
    ],
    cards: [
      card(
        'x-work-radar-rails',
        '업무 자동화 및 도구 연동',
        'Workflow automation and tool integration',
        'RPA · MCP',
        'RPA · MCP',
        '반복 작업을 자동화하고 MCP 서버로 AI 에이전트와 업무 도구를 연결합니다.',
        'Automate repetitive tasks and connect AI agents to business tools through MCP servers.',
      ),
      card(
        'x-kip-evidence',
        '문서 검색 및 답변 생성',
        'Document retrieval and answer generation',
        'RAG',
        'RAG',
        '여러 형식의 문서를 파싱하고 색인화해 답변의 근거를 원문에서 확인할 수 있게 합니다.',
        'Parse and index documents in multiple formats and link generated answers to source passages.',
      ),
      card(
        'x-boule',
        'AI 에이전트 권한 관리',
        'AI agent access control',
        'AI Agent',
        'AI Agent',
        '에이전트의 실행 권한과 승인 절차를 정의하고 작업 내역을 감사 로그에 남깁니다.',
        'Define agent permissions and approval steps and log actions for audit.',
      ),
    ],
  },
  {
    key: 'infra',
    label: copy('인프라 · DevOps', 'Infrastructure & DevOps'),
    blurb: copy('클라우드 설계 · 구축 · 배포 자동화 · 관제', 'Cloud architecture, provisioning, delivery and monitoring'),
    tools: 'AWS · GCP · Terraform · CI/CD',
    examples: [{ href: '/s/devops', title: copy('인프라 구축과 배포 시뮬레이션', 'Infrastructure and deployment simulation') }],
    cards: [
      card(
        'x-lab-cloud-layout',
        '클라우드 인프라 설계 및 구축',
        'Cloud architecture and provisioning',
        'AWS · GCP',
        'AWS · GCP',
        '서비스의 트래픽과 가용성 요구사항에 맞춰 서버, 로드 밸런서, 데이터베이스를 구성합니다.',
        'Configure compute, load balancing and databases to meet traffic and availability requirements.',
      ),
      card(
        'x-lab-infra-code',
        '인프라 코드화 및 환경 관리',
        'Infrastructure as code and environment management',
        'Terraform',
        'Terraform',
        '클라우드 자원을 Terraform 모듈로 정의하고 환경별 설정을 분리해 같은 구성을 재현합니다.',
        'Define cloud resources in reusable Terraform modules and isolate environment settings for reproducible deployments.',
      ),
      card(
        'x-lab-failover',
        '컨테이너 운영 및 고가용성 구성',
        'Container orchestration and high availability',
        'ECS Fargate',
        'ECS Fargate',
        '여러 가용 영역에 컨테이너를 분산하고 장애가 발생하면 정상 인스턴스로 트래픽이 전환되도록 구성합니다.',
        'Distribute containers across availability zones and route traffic to healthy instances during failures.',
      ),
      card(
        'x-devops',
        '빌드 및 배포 자동화',
        'Build and deployment automation',
        'CI/CD',
        'CI/CD',
        '코드 변경부터 이미지 빌드와 롤링 배포까지 자동화하고 상태 검사에 실패하면 이전 버전으로 되돌립니다.',
        'Automate image builds and rolling deployments on code changes and roll back releases that fail health checks.',
      ),
      card(
        'x-lab-observability',
        '서비스 모니터링 및 비용 관리',
        'Service monitoring and cost management',
        'Sentry · CloudWatch',
        'Sentry · CloudWatch',
        '오류 기록과 로그, 성능 지표를 대조해 장애 원인을 추적하고 클라우드 예산 알림을 설정합니다.',
        'Correlate errors, logs and performance metrics to diagnose incidents and configure cloud budget alerts.',
      ),
    ],
  },
  {
    key: 'process',
    label: copy('기구 설계 · 공정기술', 'Mechanical & process engineering'),
    blurb: copy('기구 · 지그 · 공정 검증 · 설비 · 비전 검사', 'Fixtures, process validation, equipment and machine vision'),
    tools: 'CAD · LOB · DOE · Vision',
    examples: [
      { href: '/s/hardware-design', title: copy('키오스크 기구 설계', 'Kiosk mechanical design') },
      { href: '/projects/line-innovation', title: copy('생산라인 개선', 'Production line engineering') },
    ],
    cards: [
      card(
        'x-hw-design',
        '기구 설계 및 도면 작성',
        'Mechanical design and drafting',
        'DraftSight · QueryCAD',
        'DraftSight · QueryCAD',
        '부품 배치와 체결 구조를 설계하고 CAD 도면을 바탕으로 외주 제작을 관리합니다.',
        'Design component layouts and fastenings, prepare CAD drawings and coordinate fabrication.',
      ),
      card(
        'x-lab-fixture',
        '작업·검사 지그 설계',
        'Assembly and inspection fixture design',
        'Jig',
        'Jig',
        '작업 동작과 검사 순서를 분석해 부품 위치를 잡고 고정하는 지그를 설계합니다.',
        'Design locating and holding fixtures around assembly movements and inspection steps.',
      ),
      card(
        'x-lob-balance',
        '생산능력 분석 및 라인 밸런싱',
        'Capacity analysis and line balancing',
        'LOB',
        'LOB',
        '공정별 사이클 타임과 표준시간을 비교해 병목을 찾고 작업을 재배분합니다.',
        'Compare cycle times with standard times to identify bottlenecks and rebalance work.',
      ),
      card(
        'x-weld-doe',
        '실험계획 및 공정 조건 검증',
        'Experimental design and process validation',
        'DOE',
        'DOE',
        '스팟·레이저·초음파 용접의 주요 변수를 선정하고 실험으로 적정 조건을 검증합니다.',
        'Select process variables and test operating ranges for spot, laser and ultrasonic welding.',
      ),
      card(
        'x-robot-teach',
        '산업용 로봇 티칭 및 설비 보전',
        'Robot teaching and equipment maintenance',
        'PM/BM',
        'PM/BM',
        '로봇의 작업 경로를 설정하고 설비의 예방 점검과 고장 수리를 관리합니다.',
        'Program robot paths and manage preventive maintenance and breakdown repairs.',
      ),
      card(
        'x-vision-reverse',
        '비전 검사 및 불량 검출',
        'Machine vision inspection',
        'Vision',
        'Vision',
        '부품의 방향과 조립 상태를 판별할 수 있도록 영상 검사 기준을 설정합니다.',
        'Define visual inspection criteria for part orientation and assembly defects.',
      ),
    ],
  },
  {
    key: 'manufacturing',
    label: copy('생산 · 품질관리', 'Production & quality management'),
    blurb: copy('생산계획 · 원가 · 재고 · 추적성 · 품질보증', 'Planning, costing, inventory, traceability and quality assurance'),
    tools: 'MRP · SCM · ERP · PFMEA',
    examples: [
      { href: '/projects/smart-factory', title: copy('스마트 팩토리', 'Smart factory') },
      { href: '/projects/traceability', title: copy('공정 추적성 관리', 'Process traceability') },
    ],
    cards: [
      card(
        'x-mrp',
        '생산계획 및 자재소요량 산정',
        'Production and material planning',
        'MRP',
        'MRP',
        '생산계획과 부품표를 기준으로 재고와 조달 기간을 반영해 발주량과 시점을 정합니다.',
        'Calculate order quantities and dates from production schedules, bills of materials, stock and lead times.',
      ),
      card(
        'x-cost',
        '인력 운영 및 제조원가 분석',
        'Workforce planning and cost analysis',
        'OPEX',
        'OPEX',
        '생산능력에 맞춰 인원과 공수를 배분하고 자재비와 운영비의 변동 원인을 분석합니다.',
        'Allocate labor by capacity and analyze changes in material and operating costs.',
      ),
      card(
        'x-scm',
        '재고 및 물류 관리',
        'Inventory and logistics management',
        'SCM',
        'SCM',
        '입출고 기록과 재고회전율을 분석해 자재 공급과 창고 간 이송 계획을 조정합니다.',
        'Use stock movements and turnover to adjust supply and warehouse transfers.',
      ),
      card(
        'x-smart-factory',
        '생산관리 시스템 도입',
        'Production system implementation',
        'ERP',
        'ERP',
        '현장의 입출고와 생산실적 기록 절차를 정의하고 ERP에 반영합니다.',
        'Map inventory transactions and production reporting into ERP workflows.',
      ),
      card(
        'x-sn-trace',
        '이력 추적 및 검사 기록 관리',
        'Traceability and inspection records',
        'LOT · S/N',
        'LOT · S/N',
        '자재 로트와 제품 일련번호를 연결해 공정 이력을 추적하고 검사성적서 발행을 자동화합니다.',
        'Link material lots to serial numbers, trace process history and automate inspection reports.',
      ),
      card(
        'x-lab-process-risk',
        '공정 위험 분석 및 작업 표준화',
        'Process risk analysis and standardization',
        'PFMEA',
        'PFMEA',
        '공정별 고장 유형과 영향을 분석하고 공정 흐름도, 관리계획서, 표준작업서를 작성합니다.',
        'Analyze failure modes and effects and prepare process flow diagrams, control plans and work instructions.',
      ),
      card(
        'x-lab-quality-audit',
        '품질경영시스템 및 인증 관리',
        'Quality systems and certification',
        'IATF 16949',
        'IATF 16949',
        'SQ·ISO·IATF 16949 인증 요건에 맞춰 현장 절차와 품질 기록을 관리합니다.',
        'Maintain procedures and quality records for SQ, ISO and IATF 16949 certification.',
      ),
    ],
  },
  {
    key: 'ops',
    label: copy('제품 기획 · 프로젝트 관리', 'Product planning & project management'),
    blurb: copy('요구사항 · 일정 · 자원 배분 · 조직 운영', 'Requirements, scheduling, resourcing and team operations'),
    tools: 'PRD · WBS · OKR',
    examples: [
      { href: '/projects/notion-os', title: copy('조직 운영 체계', 'Team operations') },
      { href: '/projects/kiosk-app', title: copy('키오스크 제품 기획', 'Kiosk product planning') },
    ],
    cards: [
      card(
        'x-lab-requirements',
        '제품 기획 및 요구사항 정의',
        'Product planning and requirements',
        'PRD',
        'PRD',
        '사용자의 업무 흐름을 분석해 필요한 기능과 우선순위를 정하고 요구사항을 문서화합니다.',
        'Analyze user workflows, prioritize features and document product requirements.',
      ),
      card(
        'x-lab-schedule',
        '프로젝트 일정 및 진척 관리',
        'Project scheduling and tracking',
        'WBS · Gantt',
        'WBS · Gantt',
        '작업별 선후 관계를 정하고 인력과 시간을 배분해 계획 대비 진척을 관리합니다.',
        'Break projects into tasks, allocate staff and time, map dependencies and track progress against the schedule.',
      ),
      card(
        'x-notion-os',
        '목표 관리 및 협업 체계 구축',
        'Goal setting and team coordination',
        'OKR · KPI',
        'OKR · KPI',
        '팀 목표와 성과 지표를 정하고 업무 목록, 개발 문서, 운영 절차를 연결합니다.',
        'Set team goals and metrics and connect backlogs, development documents and operating procedures.',
      ),
      card(
        'x-decision-os',
        '의사결정 기준 수립 및 기록 관리',
        'Decision criteria and record keeping',
        'Decision log',
        'Decision log',
        '대안별 평가 기준을 정하고 결정 근거와 후속 조치를 기록해 진행 상황을 추적합니다.',
        'Define criteria for comparing options and track decisions, rationale and follow-up actions.',
      ),
    ],
  },
]

// 클립보드(/skills)의 글자 — 허브(영역 점검표)와 영역 장(역량 목록).
export const SKILLS_HUB = {
  title: copy('핵심 역량', 'Core skills'),
  examples: copy('관련 사례', 'Examples'),
  practice: copy('학습 · 실습', 'Coursework'),
  areas: copy('영역', 'Areas'),
  colNo: copy('번호', 'No.'),
  colArea: copy('영역', 'Area'),
  colWorks: copy('역량', 'Skills'),
  colTools: copy('기법 · 도구', 'Methods & tools'),
  colCount: copy('수량', 'Qty'),
  colCheck: copy('확인', 'Check'),
  scenes: copy('관련 장면', 'Related scenes'),
  related: copy('다른 영역', 'Other area'),
  colItem: copy('역량 · 수행 범위', 'Skill · scope'),
  total: copy('합계', 'Total'),
  sheetNo: copy('문서', 'Doc'),
  revised: copy('개정', 'Rev.'),
  inlineNote: copy('역량을 선택하면 바로 아래에서 장면이 재생됩니다.', 'Select a skill to play its scene below.'),
  note: copy('역량을 선택하면 관련 사례가 홀로그램에 재생됩니다.', 'Select a skill to play a related example on the hologram.'),
  holoIdle: copy('영역을 고르면 장면이 떠오릅니다', 'Pick an area to project its scenes'),
  hubNote: copy('영역을 선택하면 세부 역량과 관련 사례를 볼 수 있습니다.', 'Select an area to explore skills and related examples.'),
}

// 점검표 양식 칸에 펜으로 써 넣는 값(문서 번호 · 개정)
export const SKILLS_FORM = { doc: 'SK-01', rev: '2026.12' }
