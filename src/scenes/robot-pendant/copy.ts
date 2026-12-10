// robot-pendant — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 티칭 펜던트에 실제로 찍히는 것만 — 스텝 이름 · TP 주석 · I/O 라벨 · PLC 스텝 · 로그 · 토스트. 설명문 · 역량 서술은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  // WAYPOINTS 와 같은 순서 — name: 상세 제목, cm: TP 라인 주석, regs: 레지스터 칩
  waypoints: [
    {
      name: l('용접 접근점 교시', 'Weld approach point'),
      cm: l('용접 접근 — 가압 전 위치 교시', 'weld approach — pre-squeeze point'),
      regs: [{ id: 'P[1]', lab: l('접근점', 'approach') }, { id: 'W/P/R' }],
    },
    {
      name: l('스팟 용접점#1 교시', 'Spot weld point #1'),
      cm: l('용접점#1 — SPOT[SD=1] 가압→통전→유지', 'weld pt #1 — SPOT[SD=1] squeeze→weld→hold'),
      regs: [{ id: 'DO[1]', lab: l('가압', 'squeeze') }, { id: 'DO[2]', lab: l('통전', 'weld') }, { id: l('유지 200ms', 'hold 200ms') }, { id: 'FINE' }],
    },
    {
      name: l('스팟 용접점#2 교시', 'Spot weld point #2'),
      cm: l('용접점#2 — SPOT[SD=2] 박판 저전류', 'weld pt #2 — SPOT[SD=2] thin sheet, low current'),
      regs: [{ id: 'SD=2', lab: l('박판', 'thin sheet') }, { id: 'FINE' }],
    },
    {
      name: l('스팟 용접점#3 교시', 'Spot weld point #3'),
      cm: l('용접점#3 — SPOT[SD=1] 본딩', 'weld pt #3 — SPOT[SD=1] bonding'),
      regs: [{ id: 'CNT10', lab: l('블렌딩', 'blend') }, { id: 'SD=1' }],
    },
    {
      name: l('용접 건 후퇴 / 팁 점검', 'Gun retract / tip check'),
      cm: l('건 후퇴 — 팁 드레싱 위치 회피', 'gun retract — clear tip dress position'),
      regs: [{ id: 'RO[2]', lab: l('후퇴 확인', 'retract OK') }, { id: 'TIP DRESS' }],
    },
    {
      name: l('PLC 시퀀스 · 취출 로봇', 'PLC sequence · extraction robot'),
      cm: l('PLC 시퀀스 — 취출 로봇 제어', 'PLC sequence — extraction robot'),
      regs: [{ id: 'PLC STEP' }, { id: 'DI[10]', lab: l('금형 열림', 'mold open') }],
    },
    {
      name: l('GATE 취출 / 커팅', 'GATE extract / cut'),
      cm: l('Pin Point GATE 취출 중 커팅', 'Pin Point GATE cut during extract'),
      regs: [{ id: 'DO[5]', lab: l('전진', 'advance') }, { id: 'DO[6]', lab: l('커팅', 'cut') }, { id: 'GATE' }],
    },
    {
      name: l('엔드밀 사상 JIG 연동', 'End-mill finishing JIG interlock'),
      cm: l('JIG 연동 — CLAMP CHK 후 진입', 'JIG link — enter after CLAMP CHK'),
      regs: [{ id: 'DI[15]', lab: l('CLAMP', 'CLAMP') }, { id: 'WAIT' }],
    },
    {
      name: l('사상 완료 / 자동 후퇴', 'Finishing done / auto retract'),
      cm: l('사상 완료 — DI[16] 확인 후 후퇴', 'finishing done — retract on DI[16]'),
      regs: [{ id: 'DI[16]', lab: l('사상 완료', 'finish done') }, { id: 'RO[3]', lab: l('후퇴', 'retract') }],
    },
    {
      name: l('홈 복귀 / 사이클 종료', 'Return home / end of cycle'),
      cm: l('홈 복귀 — 사이클 종료', 'return home — end of cycle'),
      regs: [{ id: 'HOME' }, { id: 'CYCLE +1' }],
    },
  ],

  // 프로그램 리스트의 머리 · 구분 · I/O 라인 주석
  prog: {
    payload: l('용접건', 'WELD GUN'),
    frame: l('차체 지그 기준 / 용접건 TCP', 'body jig frame / weld gun TCP'),
    secSpot: l('===== 스팟 용접 #1~#3 좌표 교시 =====', '===== SPOT WELD #1~#3 POINT TEACH ====='),
    spot1: l('가압→통전→유지', 'squeeze→weld→hold'),
    spot2: l('박판 저전류', 'thin sheet, low current'),
    spot3: l('본딩', 'bonding'),
    retract: l('건 후퇴 확인', 'gun retract check'),
    secPlc: l('===== PLC 연동 / 취출·JIG 인터락 =====', '===== PLC LINK / EXTRACT·JIG INTERLOCK ====='),
    moldOpen: l('금형 열림', 'mold open'),
    gateCut: l('GATE 커팅', 'GATE cut'),
    finishDone: l('사상 완료', 'finishing done'),
  },

  io: {
    do1: l('용접 가압', 'Weld squeeze'),
    do2: l('통전 신호', 'Weld current'),
    ro2: l('건 후퇴', 'Gun retract'),
    do5: l('취출 전진', 'Extract advance'),
    do6: l('GATE 커팅', 'GATE cut'),
    di10: l('금형 열림', 'Mold open'),
    di15: l('JIG CLAMP', 'JIG CLAMP'),
    di16: l('사상 완료', 'Finishing done'),
    di1: l('안전 인터락', 'Safety interlock'),
    do8: l('취출 완료', 'Extract done'),
  },

  // PLC_SEQ 와 같은 순서
  plc: [
    l('운전 준비 · 원점 확인', 'Ready · home check'),
    l('DI[10] 금형 열림 = ON', 'DI[10] mold open = ON'),
    l('취출로봇 전진 (단축 SV ON)', 'Extract robot advance (axis SV ON)'),
    l('Pin Point GATE 커팅 실행', 'Pin Point GATE cut'),
    l('커팅 완료 · 취출 후퇴', 'Cut done · extract retract'),
    l('DI[15] JIG CLAMP = ON 대기', 'Wait DI[15] JIG CLAMP = ON'),
    l('로봇 JIG 진입 허가', 'Robot JIG entry permitted'),
    l('DI[16] 사상 완료 = ON', 'DI[16] finishing done = ON'),
    l('자동 후퇴 · 취출 완료 신호', 'Auto retract · extract done'),
    l('인터락 OK · 다음 사이클 RST', 'Interlock OK · next cycle RST'),
  ],

  // BG_EVENTS 와 같은 순서
  events: [
    l('DO[1]=ON · 용접 건 가압 시작', 'DO[1]=ON · gun squeeze start'),
    l('WAIT 0.30s · 가압 안정 대기', 'WAIT 0.30s · squeeze settle'),
    l('DO[2]=ON · 통전 개시', 'DO[2]=ON · weld current on'),
    l('WAIT 0.50s · 용접 유지', 'WAIT 0.50s · weld hold'),
    l('DO[2]=OFF · 통전 해제', 'DO[2]=OFF · weld current off'),
    l('DO[1]=OFF · 가압 해제 · 이동 재개', 'DO[1]=OFF · squeeze off · resume motion'),
    l('P[2] 용접 완료 · FINE STOP OK', 'P[2] weld done · FINE STOP OK'),
    l('DI[10]=ON CHK · 금형 열림 확인', 'DI[10]=ON CHK · mold open'),
    l('PLC STEP 03 → 취출 동작 개시', 'PLC STEP 03 → extract start'),
    l('DO[5]=ON · 취출 로봇 전진', 'DO[5]=ON · extract robot advance'),
    l('DO[6]=ON · GATE 커팅 실행', 'DO[6]=ON · GATE cut'),
    l('GATE 커팅 완료 · 취출 로봇 후퇴', 'GATE cut done · extract robot retract'),
    l('DI[15]=ON CHK · JIG 클램프 완료', 'DI[15]=ON CHK · JIG clamped'),
    l('PLC STEP 07 → 로봇 JIG 진입', 'PLC STEP 07 → robot JIG entry'),
    l('DI[16]=ON · 사상 완료 · 후퇴 실행', 'DI[16]=ON · finishing done · retract'),
    l('인터락 CHK: DI[10] 미수신 · 대기 중', 'Interlock CHK: DI[10] not received · waiting'),
    l('DO[3]=ON · 단축 로봇 모터 구동', 'DO[3]=ON · single-axis motor drive'),
    l('CYCLE 정상 완료 · 다음 STEP 대기', 'CYCLE complete · waiting for next STEP'),
  ],

  // 상세 패널 카드
  card: {
    force: l('가압력', 'Force'),
    current: l('전류', 'Current'),
    weldTime: l('통전', 'Weld'),
    hold: l('홀드', 'Hold'),
    io: l('I/O 상태 · DI/DO', 'I/O STATUS · DI/DO'),
    plc: l('PLC 시퀀스 · 취출/단축', 'PLC SEQ · EXTRACT/AXIS'),
    plcCols: l('STEP/조건/출력', 'STEP/COND/OUT'),
  },

  // 토스트 · 상태줄 · 로그
  msg: {
    fineStop: l('위치 확정', 'position locked'),
    cntBlend: l('통과 — 감속 없음', 'pass-through, no decel'),
    cycleToast: l('CYCLE COMPLETE · P[1]→P[10] · 재순환', 'CYCLE COMPLETE · P[1]→P[10] · LOOP'),
    loop: l('재순환', 'loop'),
    estopFirst: l('E-STOP 해제 필요', 'Release E-STOP first'),
    move: l('이동', 'move'),
    hold: l('HOLD — 피드 홀드', 'HOLD — feed hold'),
    rewound: l('REWIND — P[1] 복귀', 'REWIND — back to P[1]'),
    reteachStatus: l('P[2] 용접점 편차 검출 — 재교시 실행 중', 'P[2] weld point deviation — re-teaching'),
    reteachToast: l('! 용접점 위치 편차 — 재교시(RE-TEACH) 실행', '! Weld point deviation — RE-TEACH'),
    reteachLog: l('! P[2] 용접점 편차 검출 — RE-TEACH 시작', '! P[2] weld point deviation — RE-TEACH start'),
    reteachDoneStatus: l('RE-TEACH 완료 · 용접점 위치 수렴 OK', 'RE-TEACH done · weld point converged OK'),
    reteachDoneToast: l('P[2] 재교시 완료 — 용접점 정상 등록', 'P[2] re-taught — weld point registered'),
    reteachDoneLog: l('RE-TEACH DONE · 위치편차 0.00mm · 가압 OK', 'RE-TEACH DONE · deviation 0.00mm · squeeze OK'),
    correcting: l('용접점 위치 교정 중… 편차', 'Correcting weld point… deviation'),
    correctLog: l('P[2] 위치 보정', 'P[2] position offset'),
    jogEstop: l('E-STOP 상태 · JOG 불가', 'E-STOP active · JOG disabled'),
    jogServo: l('SERVO OFF · JOG 불가', 'SERVO OFF · JOG disabled'),
    soft: {
      SELECT: l('SELECT — 프로그램 선택', 'SELECT — program select'),
      EDIT: l('EDIT — 라인 편집', 'EDIT — line edit'),
      DATA: l('DATA — 레지스터 R[ ]', 'DATA — registers R[ ]'),
    },
    reset: l('RESET · 알람 해제', 'RESET · alarms cleared'),
    frame: l('좌표계', 'Frame'),
    mode: l('운전 모드', 'Mode'),
    servoEstop: l('E-STOP 상태 · SERVO ON 불가', 'E-STOP active · SERVO ON blocked'),
    servoOn: l('SERVO ON · 서보 투입', 'SERVO ON'),
    servoOff: l('SERVO OFF · 서보 차단', 'SERVO OFF'),
    estopOn: l('⛔ EMERGENCY STOP — 비상정지', '⛔ EMERGENCY STOP'),
    estopOff: l('E-STOP 해제 · RESET 후 SERVO ON 필요', 'E-STOP released · RESET, then SERVO ON'),
    ready: l('⏸ READY · CYCLE 대기', '⏸ READY · CYCLE WAIT'),
    loaded: l('PROG[SPOT_WLD] LOADED · P[1]~P[4] 교시 완료', 'PROG[SPOT_WLD] LOADED · P[1]~P[4] taught'),
    servoReady: l('SERVO ON · 스팟용접 로봇 READY', 'SERVO ON · spot weld robot READY'),
  },

  // 펜던트 본체
  body: {
    brand: l('티칭 펜던트 · 스팟 용접', 'Teach pendant · spot weld'),
    softSelect: l('프로그램 선택', 'Select program'),
    softEdit: l('라인 편집', 'Edit line'),
    softData: l('레지스터 R[ ]', 'Registers R[ ]'),
    softReset: l('알람 해제', 'Clear alarm'),
    softSkill: l('스킬 상세', 'Skill detail'),
    payload: l('용접 건', 'Weld gun'),
    robot: l('스팟용접 로봇', 'Spot weld robot'),
    plc: l('취출로봇 ×31', 'Extract robot ×31'),
    status: l('SPOT WELD TEACH · P[4] 포인트 교시 완료', 'SPOT WELD TEACH · P[4] taught'),
    viewport: l('스팟용접 로봇 · SERVO ON', 'Spot weld robot · SERVO ON'),
    jog: l('JOG · 수동 조작', 'JOG · manual'),
    auto: l('운전', 'RUN'),
  },

  // SKILL 화면(소프트키 SK)
  skill: {
    title: l('설비·로봇 티칭 · PLC 시퀀스', 'Robot teaching · PLC sequence'),
    head: l('현장 역량', 'Field skills'),
    // data-pillar 와 같은 순서 — name / 한 줄 작업 메모
    pillars: [
      { key: 'teach', name: l('스팟 용접 포인트 교시', 'Spot weld point teaching'), op: l('jog → P[ ] 기록', 'jog → record P[ ]') },
      { key: 'plc', name: l('PLC 시퀀스 제어', 'PLC sequence control'), op: l('STEP / 조건 / 출력', 'STEP / COND / OUT') },
      { key: 'extract', name: l('취출 로봇 개조·개선', 'Extraction robot retrofit'), op: l('GATE 커팅 / EJECT', 'GATE cut / EJECT') },
      { key: 'jig', name: l('엔드밀 사상 JIG 연동', 'End-mill finishing JIG interlock'), op: l('CLAMP CHK / 진입', 'CLAMP CHK / enter') },
      { key: 'weld-seq', name: l('용접 동작 시퀀스', 'Weld motion sequence'), op: l('가압→통전→유지', 'squeeze→weld→hold') },
    ],
    coverage: l('스킬 충족도', 'Skill coverage'),
    teachSeq: l('TEACH P[n] → 가압 → 통전 → 유지', 'TEACH P[n] → squeeze → weld → hold'),
    plcScope: l('취출로봇 ×31 · GATE 커팅 · JIG 인터락', 'Extract robot ×31 · GATE cut · JIG interlock'),
    modes: l('T1 교시 · T2 검증 · AUTO 양산', 'T1 teach · T2 verify · AUTO production'),
  },
}
