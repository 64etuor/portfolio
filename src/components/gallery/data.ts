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
  summary: LocalizedString
  skills: Skill[]
}

interface Skill {
  file: SceneFileKey
  title: LocalizedString
  tag: LocalizedString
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

// 직무 역량마다 해당 내용을 시연하는 장면을 하나씩 연결한다.
const skill = (file: SceneFileKey, ko: string, en: string, detail: string, detailEn: string): Skill => ({
  file,
  title: copy(ko, en),
  tag: copy(detail, detailEn),
})

export const SKILL_AREAS: SkillArea[] = [
  {
    key: 'dev',
    label: copy('소프트웨어 개발', 'Software development'),
    summary: copy('시스템 설계 · 웹·데스크톱 앱 개발 · 설비 연동', 'System design, web and desktop applications, equipment integration'),
    skills: [
      skill(
        'x-lab-architecture',
        '소프트웨어 아키텍처 설계',
        'Software architecture',
        '클라이언트·서버 역할 분리 및 API·데이터 흐름 설계',
        'Client–server architecture, API contracts and data flows',
      ),
      skill(
        'x-lab-frontend',
        '프론트엔드 개발',
        'Frontend development',
        'TypeScript·React·Next.js 기반 웹 UI 개발 및 상태 관리',
        'Web interfaces and state management with React, TypeScript and Next.js',
      ),
      skill(
        'x-lab-api-flow',
        '백엔드 개발',
        'Backend development',
        'Python·FastAPI·Django 기반 REST API 설계 및 구현',
        'REST API design and implementation with Python, FastAPI and Django',
      ),
      skill(
        'x-lab-desktop-app',
        '데스크톱 앱 개발',
        'Desktop application development',
        'Electron 기반 작업자용 앱 및 Tauri·Rust 기반 업무 앱 개발',
        'Operator interfaces with Electron and productivity applications with Tauri and Rust',
      ),
      skill(
        'x-mes-line',
        '설비·시스템 연동',
        'Equipment and systems integration',
        'OPC UA·TCP/IP 기반 설비 데이터 수집 및 검사기 연동',
        'Equipment data acquisition and inspection interfaces over OPC UA and TCP/IP',
      ),
      skill(
        'x-lab-field-app',
        '업무용 앱 개발',
        'Business application development',
        'Power Apps·AppSheet 기반 실적 관리 및 검사성적서 발행 자동화',
        'Production tracking and automated inspection reports with Power Apps and AppSheet',
      ),
      skill(
        'x-lab-spatial-ui',
        '3D 그래픽 개발',
        '3D graphics development',
        'Three.js·WebGL 기반 3D 장면 구현 및 렌더링 최적화',
        'Interactive 3D scenes and rendering optimization with Three.js and WebGL',
      ),
    ],
  },
  {
    key: 'data',
    label: copy('데이터 분석 · 머신러닝', 'Data analysis & machine learning'),
    summary: copy('데이터 엔지니어링 · 통계 분석 · BI · 예측 모델링', 'Data engineering, statistical analysis, business intelligence and predictive modeling'),
    skills: [
      skill(
        'x-lab-data-validation',
        '데이터 엔지니어링',
        'Data engineering',
        'Python·SQL 기반 생산·검사 데이터 수집, 정제 및 정합성 검증',
        'Collecting, cleaning and validating production and inspection data with Python and SQL',
      ),
      skill(
        'x-db-model',
        '데이터베이스 설계',
        'Database design',
        '관계형 데이터 모델링 및 SQL 쿼리 작성 · PostgreSQL, MySQL',
        'Relational modeling and SQL queries using PostgreSQL and MySQL',
      ),
      skill(
        'x-lab-capability',
        '통계 분석',
        'Statistical analysis',
        '공정능력지수(Cpk) 산출 및 공정별 품질 편차 분석',
        'Process capability (Cpk) calculations and analysis of quality variation',
      ),
      skill(
        'x-excel-to-db',
        '데이터 시각화 및 BI',
        'Data visualization and BI',
        '생산성·불량률·공수 KPI 대시보드 구축 및 보고서 자동화 · Power BI',
        'Power BI dashboards and automated reporting for output, defects and labor hours',
      ),
      skill(
        'x-lab-machine-learning',
        '머신러닝',
        'Machine learning',
        '의사결정나무·랜덤 포레스트·XGBoost 분류 모델 학습 및 정확도·변수 중요도 비교',
        'Training and evaluation of decision trees, random forests and XGBoost using accuracy and feature importance',
      ),
      skill(
        'x-lab-hypothesis-test',
        '탐색적 데이터 분석 및 가설 검정',
        'Exploratory data analysis and hypothesis testing',
        '결측치·이상치 처리, 분포 분석, 정규성 검정 및 t-검정',
        'Missing values, outliers, distribution analysis, normality tests and t-tests',
      ),
      skill(
        'x-lab-cohorts',
        '고객 행동 분석',
        'Customer behavior analysis',
        'SQL·pandas 기반 코호트별 리텐션 분석 및 Tableau 시각화',
        'Cohort retention analysis with SQL and pandas, visualization in Tableau',
      ),
    ],
  },
  {
    key: 'ai',
    label: copy('AI · 자동화', 'AI & automation'),
    summary: copy('업무 자동화 · 문서 검색 · AI 에이전트 개발', 'Workflow automation, document retrieval and AI agents'),
    skills: [
      skill(
        'x-work-radar-rails',
        '업무 자동화',
        'Workflow automation',
        '일정·작업 데이터 자동 수집 및 승인 절차 설계',
        'Automated collection of tasks and calendar events with approval workflows',
      ),
      skill(
        'x-kip-evidence',
        '문서 검색 시스템 개발',
        'Document search development',
        '문서 파싱·색인 및 출처를 제시하는 검색 증강 생성(RAG)',
        'Document parsing, indexing and retrieval-augmented generation (RAG) with citations',
      ),
      skill(
        'x-lab-search-ranking',
        '검색 품질 평가',
        'Search quality evaluation',
        '검색 결과 순위 및 정답 문서 포함률 평가 · MRR, Recall@10',
        'Ranking and retrieval evaluation with MRR and Recall@10',
      ),
      skill(
        'x-boule',
        'AI 에이전트 개발',
        'AI agent development',
        'MCP 기반 업무 도구 연동 및 에이전트 실행 권한·승인 절차 설계',
        'MCP tool integration, agent permissions and approval workflows',
      ),
    ],
  },
  {
    key: 'infra',
    label: copy('인프라 · DevOps', 'Infrastructure & DevOps'),
    summary: copy('클라우드 설계 · 서버 운영 · 배포 자동화 · 장애 대응', 'Cloud architecture, service operations, deployment and incident response'),
    skills: [
      skill(
        'x-lab-cloud-layout',
        '클라우드 인프라 설계',
        'Cloud infrastructure design',
        'AWS·GCP 인프라 구축, 부하 분산 및 데이터베이스 구성',
        'AWS and GCP infrastructure, load balancing and database provisioning',
      ),
      skill(
        'x-lab-infra-code',
        '인프라 구축 자동화',
        'Infrastructure automation',
        'Terraform 모듈 설계 및 개발·운영 환경 분리',
        'Terraform modules and separate development and production environments',
      ),
      skill(
        'x-lab-failover',
        '컨테이너 운영',
        'Container operations',
        'Docker·ECS Fargate 기반 다중 가용 영역 구성 및 장애 전환',
        'Multi-zone container deployment and failover with Docker and ECS Fargate',
      ),
      skill('x-devops', '배포 자동화', 'Deployment automation', 'CI/CD 파이프라인 구축, 롤링 배포 및 자동 롤백', 'CI/CD pipelines, rolling deployments and automatic rollback'),
      skill(
        'x-lab-observability',
        '서비스 모니터링 및 장애 대응',
        'Monitoring and incident response',
        'CloudWatch·Sentry 기반 로그 분석, 오류 추적 및 비용 모니터링',
        'Log analysis, error tracking and cost monitoring with CloudWatch and Sentry',
      ),
    ],
  },
  {
    key: 'process',
    label: copy('공정기술 · 기구 설계', 'Process & mechanical engineering'),
    summary: copy('공정 설계·개선 · 생산성 분석 · 치공구 설계 · 설비 보전', 'Process optimization, line balancing, tooling and equipment maintenance'),
    skills: [
      skill(
        'x-weld-doe',
        '공정기술',
        'Process engineering',
        '실험계획법(DOE)을 활용한 스폿·레이저 용접 및 초음파 용착 조건 최적화',
        'Design of experiments (DOE) for spot, laser and ultrasonic welding',
      ),
      skill(
        'x-hw-design',
        '기구 설계',
        'Mechanical design',
        '부품 배치·체결 구조 설계, CAD 도면 작성 및 외주 제작 관리',
        'Component layout, fastening design, CAD drafting and supplier coordination',
      ),
      skill(
        'x-lab-fixture',
        '치공구 설계',
        'Tooling design',
        '작업 동작과 검사 순서를 고려한 조립·검사 지그 설계',
        'Assembly and test fixtures designed around operator motions and inspection sequences',
      ),
      skill(
        'x-lob-balance',
        '생산성 분석 및 공정 개선',
        'Productivity analysis and process improvement',
        '생산능력·사이클 타임 분석, 라인 밸런싱(LOB) 및 표준시간 관리',
        'Capacity and cycle time analysis, line balancing and standard time management',
      ),
      skill('x-robot-teach', '설비 자동화', 'Industrial automation', '산업용 로봇 티칭 및 스폿 용접 경로 설정', 'Industrial robot teaching and spot welding path programming'),
      skill(
        'x-lab-maintenance',
        '설비 관리 및 보전',
        'Equipment maintenance',
        '설비 예방보전(PM)·고장보전(BM) 및 작업 안전관리',
        'Preventive and corrective maintenance and workplace safety',
      ),
      skill(
        'x-vision-reverse',
        '비전 검사',
        'Machine vision inspection',
        '비전 검사 로직 검증 및 부품 역삽 검출',
        'Validation of vision inspection logic and detection of reversed parts',
      ),
    ],
  },
  {
    key: 'manufacturing',
    label: copy('생산관리 · 원가관리 · 품질관리', 'Production, cost & quality management'),
    summary: copy('생산계획 · 제조원가 분석 · 자재·재고관리 · 품질보증', 'Production planning, manufacturing cost analysis, supply chain management and quality assurance'),
    skills: [
      skill(
        'x-mrp',
        '생산관리',
        'Production management',
        '생산·자재소요계획(MRP) 수립, 실적 관리 및 인원·공수 배분',
        'Production planning, MRP, output tracking and labor allocation',
      ),
      skill(
        'x-cost',
        '원가관리',
        'Cost management',
        '자재 단가·사용량과 투입 공수에 따른 제조원가 및 운영비 분석',
        'Manufacturing cost and operating expense analysis by material price, usage and labor hours',
      ),
      skill('x-scm', '공급망관리', 'Supply chain management', '자재 조달, 구매 단가 검토 및 재고·물류 흐름 관리', 'Procurement, price reviews, inventory control and logistics'),
      skill(
        'x-smart-factory',
        '생산관리 시스템 구축',
        'Manufacturing systems implementation',
        'MES 설계·개발 및 ERP·창고관리시스템(WMS) 운영',
        'MES design and development, ERP and warehouse management system operations',
      ),
      skill(
        'x-sn-trace',
        '제품 이력관리',
        'Product traceability',
        '원자재 로트와 제품 일련번호를 연계한 공정 이력 및 불량 범위 추적',
        'Material lot and serial number traceability for production history and defect containment',
      ),
      skill(
        'x-lab-process-risk',
        '품질관리',
        'Quality control',
        '공정 위험 분석(PFMEA), 관리계획서·공정흐름도·작업표준서 작성 및 4M 관리',
        'Process FMEA, control plans, process flow diagrams, work instructions and 4M change control',
      ),
      skill(
        'x-lab-quality-audit',
        '품질보증',
        'Quality assurance',
        'SQ·ISO·IATF 16949 인증 관리, 품질 심사 대응 및 시정조치',
        'SQ, ISO and IATF 16949 certification, audit preparation and corrective actions',
      ),
    ],
  },
  {
    key: 'ops',
    label: copy('제품 기획 · 프로젝트 관리', 'Product planning & project management'),
    summary: copy('제품 기획 · 요구사항 관리 · 일정 관리 · 조직 운영', 'Product planning, requirements, scheduling and team operations'),
    skills: [
      skill(
        'x-lab-requirements',
        '제품 기획',
        'Product planning',
        '사용자 요구사항 정의, 기능 명세 및 인수 조건 수립',
        'User requirements, functional specifications and acceptance criteria',
      ),
      skill(
        'x-lab-schedule',
        '프로젝트 관리',
        'Project management',
        'WBS·간트 차트 기반 업무 분담, 일정 수립 및 진척 관리',
        'Work breakdown, scheduling and progress tracking with WBS and Gantt charts',
      ),
      skill(
        'x-lab-team-allocation',
        '팀 관리 및 인력 교육',
        'Team leadership and training',
        '생산 인력 배치, 현장 작업 지도 및 공정기술 교육',
        'Staff allocation, shop-floor supervision and process engineering training',
      ),
      skill(
        'x-notion-os',
        '조직 운영',
        'Team operations',
        '성과 지표 설정 및 부서 간 문서·업무 관리 체계 구축',
        'Performance indicators, cross-functional documentation and task management',
      ),
    ],
  },
]

// 클립보드(/skills)의 글자 — 허브(영역 점검표)와 영역 장(역량 목록).
export const SKILLS_HUB = {
  title: copy('핵심 역량', 'Core skills'),
  areas: copy('영역', 'Areas'),
  colNo: copy('번호', 'No.'),
  colArea: copy('영역', 'Area'),
  colWorks: copy('역량', 'Skills'),
  colCount: copy('역량', 'Skills'),
  colCheck: copy('확인', 'Check'),
  demo: copy('시연', 'Demo'),
  scenes: copy('관련 장면', 'Related scenes'),
  colItem: copy('직무 역량', 'Professional skills'),
  total: copy('합계', 'Total'),
  sheetNo: copy('문서', 'Doc'),
  revised: copy('개정', 'Rev.'),
  inlineNote: copy('역량을 선택하면 아래에서 시연을 볼 수 있습니다.', 'Select a skill to view its demo below.'),
  note: copy('역량을 선택하면 홀로그램에서 시연을 볼 수 있습니다.', 'Select a skill to project its demo.'),
  holoIdle: copy('영역을 고르면 장면이 떠오릅니다', 'Pick an area to project its scenes'),
  hubNote: copy('영역을 선택하면 세부 역량과 관련 장면을 볼 수 있습니다.', 'Select an area to explore skills and related scenes.'),
}

// 점검표 양식 칸에 펜으로 써 넣는 값(문서 번호 · 개정)
export const SKILLS_FORM = { doc: 'SK-01', rev: '2026.12' }
