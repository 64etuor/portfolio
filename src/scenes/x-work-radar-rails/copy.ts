// x-work-radar-rails — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 데스크톱 앱 화면에 실제로 뜨는 것만 — 신호 소스 · 보드 · 레일 · 게이트 · 잡 · 로그. 슬로건 · 소개 문구 · 스택 칩은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  aria: l('Work Radar · 결정 레일 · 자동화 레일', 'Work Radar · decision rail · automation rail'),
  title: l('WORK RADAR', 'WORK RADAR'),
  // SOURCES 와 같은 순서
  sources: [l('Google Calendar', 'Google Calendar'), l('GitHub PR', 'GitHub PR'), l('Notion 백로그·안건', 'Notion backlog · agenda'), l('로컬 worktree', 'Local worktree'), l('agent 세션', 'Agent session')],
  matrix: l('Capture Board · Eisenhower', 'Capture Board · Eisenhower'),
  urgent: l('긴급 →', 'urgent →'),
  important: l('중요 ↑', 'important ↑'),
  decision: l('결정 레일', 'Decision rail'),
  auto: l('제안·실행 레일 · Codex', 'Proposal · execution rail · Codex'),
  gate: l('사람 승인', 'Human approval'),
  proposal: l('제안 · 승인 대기', 'proposal · awaiting approval'),
  pads: [l('백로그', 'Backlog'), l('안건', 'Agenda'), l('일정', 'Schedule')],
  job: l('Codex job', 'Codex job'),
  sandbox: l('sandbox', 'sandbox'),
  killed: l('kill · cost cap', 'kill · cost cap'),
  rings: [l('timeout', 'timeout'), l('max turns', 'max turns'), l('cost cap', 'cost cap')],
  logTitle: l('accept / reject log', 'accept / reject log'),
  // [verb, 내용] — verb 는 로그 키워드라 언어와 무관
  log: [
    { verb: 'run', text: l('job-07 · read_only', 'job-07 · read_only') },
    { verb: 'kill', text: l('job-08 · cost cap', 'job-08 · cost cap') },
    { verb: 'proposal', text: l('job-07 → awaiting_approval', 'job-07 → awaiting_approval') },
    { verb: 'accept', text: l('job-07 · 사람 · 로컬 기록', 'job-07 · human · local record') },
  ],
}
