// 역량별 시뮬레이션의 단계 이름과 설명.
import { l } from '../_host/copy'
export const LABS = {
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
    caption: l('점검 기록에서 누락된 항목을 찾아 시정조치와 재검증 결과를 남깁니다.', 'Trace a missing inspection record through corrective action and verification.'),
  },
  'process-risk': {
    tech: 'PFMEA · CP · SOP',
    steps: [l('고장 유형', 'Failure mode'), l('관리 항목', 'Control plan'), l('작업 표준', 'Work steps')],
    caption: l('부품 역삽 위험을 검사 항목과 작업 순서에 연결합니다.', 'Translate a reversed part risk into an inspection and a work instruction.'),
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
    steps: [l('주문 선택', 'Select job'), l('작업 시작', 'Start job'), l('상태 반영', 'Sync views')],
    caption: l('작업자가 상태를 바꾸면 두 화면이 같은 작업 지시를 표시합니다.', 'An operator starts a job and both clients reflect the change.'),
  },
  'api-flow': {
    tech: 'OPC UA · FastAPI',
    steps: [l('센서 읽기', 'Read sensor'), l('요청 검증', 'Validate'), l('기록 저장', 'Commit')],
    caption: l('설비에서 온 측정값을 검증한 뒤 이력에 저장합니다.', 'Validate each reading before writing it to the production log.'),
  },
}
export type LabId = keyof typeof LABS
export const simulation = l('시뮬레이션', 'Simulation')
export const autoplay = l('자동 재생', 'Auto play')
export const labels = {
  'api-flow': [l('온도 센서', 'Thermal sensor'), l('형식 검사', 'Schema check'), l('생산 이력', 'Production log')],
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
  'process-risk': [l('커넥터 역삽', 'Reversed plug'), l('방향 확인', 'Check orientation'), l('표시 정렬 후 체결', 'Align marks, then fit')],
  'quality-audit': [
    l('설비 점검표', 'Maintenance log'),
    l('교정 기록', 'Calibration log'),
    l('검사성적서', 'Test report'),
    l('서명 누락', 'Unsigned'),
    l('재검증 완료', 'Verified'),
  ],
  requirements: [l('같은 번호로 두 번 등록', 'Serial entered twice'), l('일련번호 중복 금지', 'Unique serial required'), l('두 번째 요청 거부', 'Reject second request')],
  schedule: [l('기획', 'Plan'), l('개발', 'Build'), l('검증', 'Test'), l('배포', 'Ship'), l('완료 예정', 'Delivery')],
} satisfies Record<LabId, ReturnType<typeof l>[]>
