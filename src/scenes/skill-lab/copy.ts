// 역량별 시뮬레이션의 단계 이름과 설명.
import { l } from '../_host/copy'
export const LABS = {
  architecture: {
    tech: 'Client · API · Database',
    steps: [l('화면 요청', 'Request'), l('업무 로직', 'Service'), l('데이터 조회', 'Query')],
    caption: l('클라이언트가 예약 목록을 요청하면 서버가 권한을 확인하고 저장된 예약을 조회합니다.', 'The service authorizes the request and reads the bookings from storage.'),
  },
  frontend: {
    tech: 'React · Next.js',
    steps: [l('일정 조회', 'Calendar'), l('시간 선택', 'Select slot'), l('예약 확정', 'Confirm')],
    caption: l('예약 시간을 선택하면 달력과 모바일 요약에 같은 선택 상태가 반영됩니다.', 'The calendar and mobile summary reflect the same selected appointment.'),
  },
  'field-app': {
    tech: 'Power Apps · Power Automate',
    steps: [l('제품 스캔', 'Scan'), l('검사 입력', 'Inspect'), l('성적서 발행', 'Report')],
    caption: l('제품을 스캔해 측정값을 기록하면 해당 일련번호의 검사성적서가 생성됩니다.', 'A scan links the measurement to a serial number and generates an inspection report.'),
  },
  'machine-learning': {
    tech: 'scikit-learn · XGBoost',
    steps: [l('의사결정나무', 'Decision tree'), l('랜덤 포레스트', 'Random forest'), l('XGBoost', 'XGBoost')],
    caption: l(
      '같은 합성 데이터로 학습한 세 모델을 검증 표본 120개로 비교합니다. 붉은 고리는 오분류입니다.',
      'Three models trained on the same synthetic data, evaluated on 120 held-out samples. Red rings mark errors.',
    ),
  },
  'hypothesis-test': {
    tech: 'EDA · Welch t-test',
    steps: [l('분포 탐색', 'Distribution'), l('평균 비교', 'Means'), l('가설 검정', 'Test')],
    caption: l(
      '두 표본의 평균 차이를 양측 웰치 t-검정으로 평가합니다. 점 하나는 관측값 한 개입니다.',
      'Compare two sample means using a two-sided Welch t-test. Each point represents one observation.',
    ),
  },
  cohorts: {
    tech: 'SQL · Cohort analysis',
    steps: [l('가입 주차', 'Acquisition'), l('잔존율', 'Retention'), l('추세 비교', 'Trend')],
    caption: l(
      '행은 가입 집단, 열은 가입 후 경과 주입니다. 같은 집단의 첫 주와 6주 후 재방문율을 비교합니다.',
      'Rows group users by signup week. Columns show elapsed weeks. Compare weeks 1 and 6 for cohort C2.',
    ),
  },
  'search-ranking': {
    tech: 'Recall@10 · MRR',
    steps: [l('초기 순위', 'Baseline'), l('재정렬', 'Rerank'), l('평가', 'Score')],
    caption: l(
      '네 질의의 정답 문서가 상위 10개에 포함되는지, 몇 번째에 나타나는지 비교합니다.',
      'Track each relevant document across four queries, measuring top-ten recall and reciprocal rank.',
    ),
  },
  maintenance: {
    tech: 'PM · BM',
    steps: [l('정기 점검', 'Inspect'), l('원인 진단', 'Diagnose'), l('재검증', 'Verify')],
    caption: l(
      '모터 진동 이상을 확인하고 베어링을 점검한 뒤 정비 전후의 진동값을 비교합니다.',
      'Inspect the bearing after a vibration alert, then compare readings before and after service.',
    ),
  },
  'team-allocation': {
    tech: 'Staffing · OJT',
    steps: [l('인원 확인', 'Staffing'), l('현장 교육', 'Coaching'), l('배치 확정', 'Assign')],
    caption: l(
      '검사 공정의 부족 인원을 확인하고 작업자 02가 숙련자 03의 지도를 받아 검사를 담당합니다.',
      'Operator 02 trains with operator 03 to cover a staffing gap at the inspection station.',
    ),
  },
  schedule: {
    tech: 'WBS · Gantt',
    steps: [l('계획', 'Plan'), l('지연 발생', 'Delay'), l('일정 재산정', 'Reschedule')],
    caption: l('선행 작업이 늦어지면 후속 작업과 완료 예정일을 다시 계산합니다.', 'A delayed dependency shifts downstream tasks and the delivery date.'),
  },
  requirements: {
    tech: 'PRD · Acceptance',
    steps: [l('사용자 문제', 'Problem'), l('기능 정의', 'Requirement'), l('인수 테스트', 'Test')],
    caption: l('중복 등록 문제를 입력 규칙과 검증 가능한 인수 조건으로 바꿉니다.', 'Turn duplicate registrations into a validation rule and an acceptance test.'),
  },
  'quality-audit': {
    tech: 'QMS · Audit',
    steps: [l('증빙 확인', 'Evidence'), l('미비점 확인', 'Finding'), l('조치 검증', 'Verify')],
    caption: l(
      '품질 심사에서 교정 기록의 서명 누락을 발견하고 보완된 기록을 재검증합니다.',
      'An audit uncovers an unsigned calibration log. The corrected record is verified before closure.',
    ),
  },
  'process-risk': {
    tech: 'PFMEA · CP · SOP',
    steps: [l('고장 유형', 'Failure mode'), l('관리 항목', 'Control plan'), l('작업 표준', 'Work steps')],
    caption: l(
      'PFMEA에서 확인한 역삽 위험을 관리계획서의 검사 기준과 작업표준서의 체결 순서에 반영합니다.',
      'A PFMEA finding defines the inspection criterion in the control plan and the assembly sequence in the work instruction.',
    ),
  },
  fixture: {
    tech: 'CAD · Fixture',
    steps: [l('부품 배치', 'Place'), l('기준면 정렬', 'Align'), l('고정 및 검사', 'Clamp')],
    caption: l('두 기준 핀에 부품을 맞추고 고정한 뒤 검사 위치를 확인합니다.', 'Locate the part with two datum pins, then clamp it for inspection.'),
  },
  observability: {
    tech: 'Sentry · CloudWatch',
    steps: [l('기준선', 'Baseline'), l('오류 급증', 'Spike'), l('원인 추적', 'Trace')],
    caption: l('오류율과 요청 로그를 대조하고 별도로 예산 사용률을 확인합니다.', 'Correlate error rates with request logs and track budget usage separately.'),
  },
  failover: {
    tech: 'ECS Fargate',
    steps: [l('정상 분산', 'Healthy'), l('장애 전환', 'Failover'), l('자동 복구', 'Recover')],
    caption: l('한 영역의 상태 검사가 실패하면 정상 영역으로 요청을 보냅니다.', 'When health checks fail, traffic moves to the healthy zone.'),
  },
  'infra-code': {
    tech: 'Terraform',
    steps: [l('모듈 정의', 'Define'), l('변경 검토', 'Plan'), l('환경 반영', 'Apply')],
    caption: l('같은 모듈에 환경별 설정을 적용하고 변경 사항을 확인합니다.', 'Review the resource plan for two environments built from one module.'),
  },
  'cloud-layout': {
    tech: 'AWS · ALB · RDS',
    steps: [l('요청 수신', 'Request'), l('부하 분산', 'Balance'), l('데이터 조회', 'Query')],
    caption: l('로드 밸런서가 요청을 분산하고 서비스가 데이터베이스를 조회합니다.', 'A load balancer distributes requests to services that query a database.'),
  },
  capability: {
    tech: 'SPC · Cpk',
    steps: [l('중심 이탈', 'Off center'), l('중심 조정', 'Center'), l('산포 축소', 'Reduce spread')],
    caption: l('규격 한계를 고정하고 평균과 표준편차에 따른 Cpk 변화를 비교합니다.', 'Compare Cpk as the mean and spread change within fixed limits.'),
  },
  'data-validation': {
    tech: 'SQL · ETL',
    steps: [l('원본 수집', 'Collect'), l('오류 분류', 'Validate'), l('통과 행 적재', 'Load')],
    caption: l('중복 일련번호와 측정값 누락을 걸러낸 뒤 정상 행만 적재합니다.', 'Filter duplicate serial numbers and missing readings before loading valid rows.'),
  },
  'av-sync': {
    tech: 'Canvas · Web Audio',
    steps: [l('도입', 'Intro'), l('전환', 'Cut'), l('엔딩', 'Outro')],
    caption: l('같은 재생 시계로 화면 전환과 효과음의 시작점을 맞춥니다.', 'A shared playhead aligns each visual cut with its sound cue.'),
  },
  'spatial-ui': {
    tech: 'WebGL · Camera',
    steps: [l('전체 보기', 'Overview'), l('대상 선택', 'Pick object'), l('시점 이동', 'Move camera')],
    caption: l('책상의 모니터를 선택하면 카메라가 화면 앞으로 이동합니다.', 'Selecting the monitor moves the camera from the desk to the screen.'),
  },
  'desktop-app': {
    tech: 'React · Electron',
    steps: [l('작업 지시 선택', 'Select job'), l('작업 시작', 'Start job'), l('상태 반영', 'Sync views')],
    caption: l('Electron 작업자 앱에서 작업을 시작하면 웹 현황판에 진행 상태가 반영됩니다.', 'Starting a work order in the Electron app updates the web dashboard.'),
  },
  'api-flow': {
    tech: 'Python · FastAPI · PostgreSQL',
    steps: [l('입력 검증', 'Validation'), l('예약 생성', 'Create booking'), l('중복 요청', 'Conflict')],
    caption: l(
      '잘못된 시간은 저장하지 않습니다. 같은 시간에 예약을 두 번 요청해도 한 건만 저장됩니다.',
      'Invalid times never reach the database. Two requests for the same slot create only one booking.',
    ),
  },
}
export type LabId = keyof typeof LABS
export const simulation = l('시뮬레이션', 'Simulation')
export const autoplay = l('자동 재생', 'Auto play')
export const labels = {
  architecture: [l('클라이언트', 'Client'), l('서비스', 'Service'), l('저장소', 'Storage')],
  frontend: [l('예약 일정', 'Bookings'), l('시간 선택', 'Select a slot'), l('예약 완료', 'Confirmed')],
  'field-app': [l('출하 검사', 'Inspection'), l('제품 번호', 'Serial'), l('측정값', 'Reading'), l('판정', 'Result'), l('저장', 'Save'), l('발행 완료', 'Issued')],
  'machine-learning': [l('변수 중요도', 'Importance'), l('정확도', 'Accuracy')],
  'hypothesis-test': [l('표본 수', 'Samples'), l('평균 차이', 'Mean difference')],
  cohorts: [l('가입 집단', 'Cohorts')],
  'search-ranking': [l('Recall@10', 'Recall@10')],
  maintenance: [l('예방보전', 'Inspection'), l('베어링 점검', 'Bearing check'), l('정비 후', 'After service')],
  'team-allocation': [l('조립', 'Assembly'), l('검사', 'Inspection'), l('포장', 'Packing'), l('작업 지도', 'Coaching'), l('검사 배치', 'Qualified')],
  'api-flow': [l('시간 형식 오류', 'Invalid time'), l('요청 거절', 'Invalid input'), l('예약 완료', 'Created'), l('예약 중복', 'Conflict')],
  'desktop-app': [l('작업 대기', 'Queued'), l('작업 중', 'Running')],
  'spatial-ui': [l('작업실', 'Workspace'), l('모니터', 'Monitor')],
  'av-sync': [l('화면', 'Picture'), l('효과음', 'Sound FX')],
  'data-validation': [l('일련번호', 'Serial no.'), l('측정값', 'Reading'), l('중복', 'Duplicate'), l('누락', 'Missing'), l('적재 완료', 'Loaded')],
  capability: [l('평균', 'Mean'), l('표준편차', 'Std. dev.')],
  'cloud-layout': [l('사용자', 'Client'), l('분산', 'Balancer'), l('서비스', 'Service'), l('데이터', 'Storage')],
  'infra-code': [l('개발 환경', 'Development'), l('운영 환경', 'Production')],
  failover: [l('정상', 'Healthy'), l('응답 없음', 'Offline'), l('복구', 'Restored')],
  observability: [l('오류율', 'Error rate'), l('월 예산', 'Monthly budget'), l('요청 로그', 'Request log')],
  fixture: [l('기준 핀', 'Datum pin'), l('검사점', 'Probe'), l('고정구', 'Clamp')],
  'process-risk': [
    l('고장 유형 · 커넥터 역삽', 'Failure · Reversed plug'),
    l('전수검사 · 극성 표시 확인', 'Check polarity on every unit'),
    l('표시 정렬 후 체결', 'Align marks, then fit'),
  ],
  'quality-audit': [
    l('설비 점검표', 'Maintenance log'),
    l('교정 기록', 'Calibration log'),
    l('검사성적서', 'Test report'),
    l('서명 누락', 'Unsigned'),
    l('재검증 완료', 'Verified'),
  ],
  requirements: [
    l('같은 번호로 두 번 등록', 'Serial entered twice'),
    l('일련번호 중복 금지', 'Unique serial required'),
    l('두 번째 요청 거부', 'Reject second request'),
    l('이미 등록된 일련번호', 'Serial exists'),
    l('동일 번호 재입력', 'Resubmit serial'),
    l('신규 저장 차단', 'Block duplicate'),
  ],
  schedule: [l('기획', 'Plan'), l('개발', 'Build'), l('검증', 'Test'), l('배포', 'Ship'), l('완료 예정', 'Delivery')],
} satisfies Record<LabId, ReturnType<typeof l>[]>
