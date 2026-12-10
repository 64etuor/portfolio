// gcode-printer — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 프린터 · 슬라이서 화면에 실제로 찍히는 것만 — 설정값 · G-code 주석 · 측정값 · 상태. 설명문 · 기능 태그는 두지 않는다.

import { l, type L } from '../_host/copy'

export const COPY = {
  brand: l('FDM 치공구 출력', 'FDM jig print'),
  chips: {
    nozzle: l('노즐', 'Nozzle'),
    bed: l('베드', 'Bed'),
    layerH: l('레이어 높이', 'Layer height'),
    infill: l('인필', 'Infill'),
    speed: l('속도', 'Speed'),
  },
  chamber: l('빌드 챔버', 'Build chamber'),
  // {n} = 총 레이어 수
  sliced: l('슬라이스 {n}레이어 · 인필 35% · 리트랙션 ON', 'Sliced {n} layers · infill 35% · retraction on'),
  eta: {
    calc: l('남은 시간 계산 중…', 'Estimating time left…'),
    // {m} 분 · {d}/{t} 이동
    left: l('남은 시간 ≈ {m}분 · {d}/{t} moves', 'Time left ≈ {m} min · {d}/{t} moves'),
    done: l('출력 완료 · 100%', 'Print complete · 100%'),
  },
  gcode: {
    heatNozzle: l('; 노즐 가열 215°C', '; heat nozzle 215°C'),
    heatBed: l('; 베드 가열 60°C', '; heat bed 60°C'),
    waitNozzle: l('; 노즐 온도 대기', '; wait for nozzle temp'),
    nozzleOff: l('; 노즐 히터 OFF', '; nozzle heater off'),
    bedOff: l('; 베드 히터 OFF', '; bed heater off'),
    motorsOff: l('; 스텝모터 정지', '; disable steppers'),
  },
  slicer: l('슬라이서 설정', 'Slicer config'),
  // data.CONFIG_RANGES 와 같은 순서
  config: [
    {
      name: l('인필 · 냉각 · 재료', 'Infill · cooling · material'),
      body: l(
        '인필 35% Gyroid / 상단·하단 솔리드 4레이어 / 팬 60% · 첫 3레이어 OFF / PETG-CF 1.75mm · 강화 노즐 0.4mm',
        'Infill 35% gyroid / top & bottom solid 4 layers / fan 60% · off for first 3 layers / PETG-CF 1.75 mm · hardened 0.4 mm nozzle',
      ),
    },
    {
      name: l('속도 · 리트랙션', 'Speed · retraction'),
      body: l(
        '출력 60mm/s · 외벽 45mm/s / 이동 180mm/s / 리트랙션 1.0mm(다이렉트) · 4–5mm(보우덴) · 45mm/s / 코너 감속 ON',
        'Print 60 mm/s · outer wall 45 mm/s / travel 180 mm/s / retraction 1.0 mm (direct) · 4–5 mm (Bowden) · 45 mm/s / corner slowdown on',
      ),
    },
    {
      name: l('레이어 · 압출', 'Layer · extrusion'),
      body: l(
        '레이어 0.20mm · 첫 레이어 0.30mm / 벽 3겹 1.2mm · 외벽 우선 / 플로우 97% / 상단·하단 솔리드 4레이어',
        'Layer 0.20 mm · first layer 0.30 mm / 3 walls, 1.2 mm · outer wall first / flow 97% / top & bottom solid 4 layers',
      ),
    },
    {
      name: l('온도', 'Temperature'),
      body: l(
        '노즐 215°C / 베드 60°C (PEI) / 챔버 35°C / M109 + M190 동시 예열',
        'Nozzle 215°C / bed 60°C (PEI) / chamber 35°C / M109 + M190 preheat together',
      ),
    },
  ],
  qc: l('품질 검사 · QC', 'QC report'),
  metrics: [
    { label: l('베드 기준면 평탄도', 'Bed datum flatness'), val: '0.08mm', cls: 'good', w: 92 },
    { label: l('카트리지 안착 유격', 'Cartridge seating clearance'), val: '0.15mm', cls: 'good', w: 78 },
    { label: l('인서트 포켓 반복성', 'Insert pocket repeatability'), val: '±0.10', cls: 'good', w: 86 },
    { label: l('외벽/홀 순서 검증', 'Wall/hole order check'), val: 'OK', cls: 'good', w: 88 },
    { label: l('인필 밀도', 'Infill density'), val: '35%', cls: 'up', w: 62 },
    { label: l('체결 보스 보강', 'Screw boss reinforcement'), val: '4EA', cls: 'up', w: 74 },
    { label: l('시제품 빌드 시간', 'Prototype build time'), val: l('42분', '42 min'), cls: 'good', w: 60 },
    { label: l('현장 피드백 반영', 'Field feedback rounds'), val: l('2회', '2'), cls: 'zero', w: 66 },
  ] as Array<{ label: L; val: string | L; cls: 'good' | 'up' | 'zero'; w: number }>,
  note: {
    label: l('PROCESS NOTE · 코너 비드 끊김', 'PROCESS NOTE · corner bead breaks'),
    text: l(
      'layer 042 카트리지 누름면 코너에서 비드 끊김. 코너 감속 · 외벽 순서 조정 후 재슬라이스.',
      'Layer 042: bead breaks at the cartridge press-face corners. Re-slice with corner slowdown and a new wall order.',
    ),
    apply: l('▶ APPLY PARAMETER NOTE — 코너 감속 / 외벽 우선', '▶ APPLY PARAMETER NOTE — corner slowdown / outer wall first'),
    applyingLabel: l('PARAMETER NOTE · 재슬라이스 중', 'PARAMETER NOTE · re-slicing'),
    applyingBtn: l('… 코너 감속 / 외벽 우선 반영 중', '… applying corner slowdown / outer wall first'),
    fixedLabel: l('PARAMETER NOTE · 비드 흐름 안정', 'PARAMETER NOTE · bead flow stable'),
    fixedText: l(
      '재슬라이스: 코너 감속, 외벽 우선, 리트랙션 거리 조정. 누름면 외곽 비드 끊김 없음.',
      'Re-sliced: corner slowdown, outer wall first, retraction distance tuned. Outer bead on the press face is continuous.',
    ),
  },
  spoolsTitle: l('재료 / 공정 스풀 · MATERIAL LIBRARY', 'MATERIAL LIBRARY'),
  // {n} / {t}
  spoolsLoaded: l('로드된 스풀 {n} / {t}', 'Spools loaded {n} / {t}'),
  spools: [
    { name: 'PETG-CF', color: '#ffb454' },
    { name: 'PLA', color: '#ffb454' },
    { name: 'ABS', color: '#ffb454' },
    { name: 'Nylon', color: '#ffb454' },
    { name: 'TPU', color: '#ffb454' },
    { name: l('노즐 0.4mm', 'Nozzle 0.4 mm'), color: '#9aa2b1' },
    { name: l('레이어 0.2mm', 'Layer 0.2 mm'), color: '#9aa2b1' },
    { name: l('인필 35%', 'Infill 35%'), color: '#9aa2b1' },
    { name: 'Cura', color: '#3ddc97' },
    { name: 'PrusaSlicer', color: '#3ddc97' },
  ] as Array<{ name: string | L; color: string }>,
  complete: {
    title: l('출력 완료 · 88 레이어', 'Print complete · 88 layers'),
    meta: l('PETG-CF · 노즐 215°C · 베드 60°C · 인필 35% Gyroid', 'PETG-CF · nozzle 215°C · bed 60°C · infill 35% gyroid'),
  },
  // 캔버스 위 지그 주석
  annot: {
    jig: l('카트리지 컷팅/누름 JIG', 'Cartridge cut/press JIG'),
    pocket: l('인서트 포켓', 'Insert pocket'),
    boss: l('체결 보스', 'Screw boss'),
    rib: l('기준 리브', 'Datum rib'),
  },
}
