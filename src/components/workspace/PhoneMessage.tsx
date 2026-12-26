'use client'

// 수납장 위 전화기 옆 — 전화 메모장(PHONE MEMO)에 손글씨로 남기는 메시지. 보내기 전에 서버와 같은 잣대(lib/message/filter)로
// 먼저 걸러 까닭을 빨간 펜으로 적어 보여 주고, 보내기는 단추가 아니라 맨 위 장을 넘겨 뜯기(usePeel). 받았다는 말은 화면 가운데
// 토스트(Workspace)가 맡고, 메모장은 장이 들려 나간 뒤 스르르 사라진다.
// 보이지 않는 칸(website)과 연 뒤 걸린 시간(elapsed)은 봇 거르기용 — 서버가 본다.
// 한글 손글씨(Poor Story — 볼펜으로 쓴 결)는 이 컴포넌트와 함께 늦게 실린다(Workspace 의 dynamic) — 쓰인 글자 조각만 받는다.
import '@fontsource/poor-story/400.css'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { DESK_COPY } from '@/lib/desk/copy'
import { judge, MESSAGE_MAX, REPLY_MAX } from '@/lib/message/filter'
import { completeDomain, suggestDomains } from '@/lib/message/domains'
import m from './PhoneMessage.module.css'
import { usePeel } from './usePeel'

type T = (c: { ko: string; en: string }) => string
type State = 'idle' | 'sending' | 'tearing' | 'sent' | { error: keyof typeof ERRORS }

const ERRORS = {
  short: DESK_COPY.msgShort,
  noise: DESK_COPY.msgNoise,
  links: DESK_COPY.msgLinks,
  long: DESK_COPY.msgLong,
  rate: DESK_COPY.msgRate,
  fail: DESK_COPY.msgFail,
}
/** 넘겨진 장이 들려 나가는 시간 — CSS .flap[data-away] 와 같다 */
const TEAR_MS = 440
/** 다 보내고 메모장이 사라지는 시간 — CSS .pad[data-gone] 과 같다 */
const AWAY_MS = 480
/** 접힌 귀 크기 — 쓸 말이 없을 때 · 있을 때 · 손을 올렸을 때 · 이따금 들썩일 때 */
const EAR = { idle: 12, ready: 30, hover: 40, nudge: 39 }

// 메모장 머리의 날짜 · 시각 — 받아 적는 사람이 손으로 채우는 칸. 분이 바뀌기 전엔 같은 글자(같은 값)를 돌려준다
let clock = { min: -1, at: 0 }
const nowMinute = () => {
  const min = Math.floor(Date.now() / 60_000)
  if (min !== clock.min) clock = { min, at: min * 60_000 }
  return clock.at
}
const noSubscribe = () => () => {}

// 개발 서버에선 실제로 보내지 않고 받은 셈 친다 — 뜯기 · 토스트를 몇 번이고 다시 볼 수 있게(쓸 말도 미리 채운다).
// 정말 보내 보려면 주소에 ?send 를 붙인다. 배포본(production)엔 해당 없다
const DRY = process.env.NODE_ENV === 'development' && typeof location !== 'undefined' && !new URLSearchParams(location.search).has('send')
const DRY_TEXT = '안녕하세요! 작업실 구경 잘 했어요. 커피 김 올라오는 거 너무 좋네요.'

// onSent — 받았다는 말은 메모가 아니라 화면 가운데에(Workspace 의 토스트), onDone — 메모장이 다 사라진 뒤 닫는다
export default function PhoneMessage({ t, onSent, onDone }: { t: T; onSent?: () => void; onDone?: () => void }) {
  const ko = t({ ko: 'ko', en: 'en' }) === 'ko'
  const at = useSyncExternalStore(noSubscribe, nowMinute, () => 0)
  const when = at ? new Date(at) : null
  const date = when ? new Intl.DateTimeFormat(ko ? 'ko-KR' : 'en-US', { month: ko ? 'long' : 'short', day: 'numeric' }).format(when) : ''
  const time = when ? new Intl.DateTimeFormat(ko ? 'ko-KR' : 'en-US', { hour: 'numeric', minute: '2-digit' }).format(when) : ''

  // 연 때 — 열린 뒤에 잰다(그리는 중엔 시계를 읽지 않는다)
  const opened = useRef(0)
  useEffect(() => {
    opened.current = Date.now()
  }, [])
  const [message, setMessage] = useState(DRY ? DRY_TEXT : '')
  const [reply, setReply] = useState('')
  const [state, setState] = useState<State>('idle')
  const text = useRef<HTMLTextAreaElement>(null)
  const [replyFocus, setReplyFocus] = useState(false)
  const [pick, setPick] = useState(0)
  const [dismissed, setDismissed] = useState(false)

  // @ 뒤에 적는 중인 주소에 맞는 것만(lib/message/domains) — 칸을 떠났거나 Esc 로 접었으면 숨는다
  const domains = replyFocus && !dismissed ? suggestDomains(reply, ko ? 'ko' : 'en') : []
  const chosen = Math.min(pick, Math.max(0, domains.length - 1))
  const choose = (d: string) => {
    setReply(completeDomain(reply, d))
    setDismissed(true)
  }
  const onReplyKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!domains.length) return
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
    if (step && !(e.key === 'ArrowRight' && e.currentTarget.selectionStart !== reply.length) && !(e.key === 'ArrowLeft' && chosen === 0)) {
      e.preventDefault()
      setPick((chosen + step + domains.length) % domains.length)
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault()
      choose(domains[chosen])
    } else if (e.key === 'Escape') {
      // 메모장을 닫지 않고 주소 고르기만 접는다
      e.stopPropagation()
      e.nativeEvent.stopImmediatePropagation()
      setDismissed(true)
    }
  }

  useEffect(() => {
    if (state !== 'tearing') return
    const id = window.setTimeout(() => setState('sent'), TEAR_MS)
    return () => window.clearTimeout(id)
  }, [state])
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  useEffect(() => {
    if (state !== 'sent') return
    const id = window.setTimeout(() => done.current?.(), AWAY_MS)
    return () => window.clearTimeout(id)
  }, [state])

  // 보내기 = 넘겨 뜯기(usePeel). 덜 끌고 놓으면 제자리로, 충분히 끌거나 톡 누르면(Enter · ⌘Enter 도) 끝까지 넘어가며 보낸다.
  // 보내는 일은 되돌릴 수 없으니 손이 그 무게를 진다. 넘어가기와 보내기가 둘 다 끝나야 장이 들려 나간다
  const form = useRef<HTMLFormElement>(null)
  const flap = useRef<HTMLDivElement>(null)
  const flapPaper = useRef<HTMLDivElement>(null)
  const busy = state === 'sending' || state === 'tearing' || state === 'sent'
  const canTear = !!message.trim() && !busy
  const [hoverEar, setHoverEar] = useState(false)
  const ear = !canTear ? EAR.idle : hoverEar ? EAR.hover : EAR.ready
  const delivered = useRef(false)
  const peel = usePeel({ sheet: form, flap, flapPaper }, ear, () => delivered.current && away())

  // 귀가 이따금 살짝 들썩여 잡아 보라고 한다
  useEffect(() => {
    if (ear !== EAR.ready || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let back = 0
    const id = window.setInterval(() => {
      peel.nudge(EAR.nudge)
      back = window.setTimeout(() => peel.nudge(EAR.ready), 240)
    }, 5200)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(back)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ear])

  function ready() {
    if (busy) return false
    const v = judge(message)
    if (v.ok) return true
    setState({ error: v.reason })
    text.current?.focus()
    return false
  }

  /** 넘겨진 장이 들려 나간다 — 받았다는 말은 그때 화면 가운데에 */
  function away() {
    onSent?.()
    setState('tearing')
  }

  async function deliver() {
    setState('sending')
    delivered.current = false
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const succeed = () => {
      delivered.current = true
      if (reduce) {
        onSent?.()
        setState('sent')
      } else if (peel.isFlipped()) away()
    }
    if (DRY) {
      await new Promise((ok) => window.setTimeout(ok, 500))
      return succeed()
    }
    const website = form.current ? (new FormData(form.current).get('website') as string) || '' : ''
    let fail: keyof typeof ERRORS | null = null
    try {
      const r = await fetch('/api/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, reply, website, elapsed: Date.now() - opened.current }),
      })
      if (r.ok) return succeed()
      const { error } = (await r.json().catch(() => ({}))) as { error?: string }
      fail = error && error in ERRORS ? (error as keyof typeof ERRORS) : r.status === 429 ? 'rate' : 'fail'
    } catch {
      fail = 'fail'
    }
    // 못 보냈으면 넘어갔던 장이 제자리로 내려앉고 까닭이 적힌다
    peel.settle()
    setState({ error: fail })
  }

  /** 끝까지 넘긴다 — 넘어가는 동안 보내기 시작한다 */
  function tear() {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) peel.flip()
    void deliver()
  }

  // 메모장에 인쇄된 머리 — 제목과 날짜 · 시각 칸. 칸 안의 값만 손글씨
  const head = (
    <div className={m.head}>
      <p className={m.title}>
        <svg viewBox="0 0 16 16" aria-hidden>
          <path d="M3.2 1.8 5.6 1.3l1.3 3.3-1.6 1.1a8 8 0 0 0 5 5l1.1-1.6 3.3 1.3-.5 2.4c-.2.7-.8 1.2-1.6 1.1C6.6 13.5 2.5 9.4 2.1 3.4c0-.8.4-1.4 1.1-1.6Z" />
        </svg>
        {t(DESK_COPY.memoTitle)}
      </p>
      <dl className={m.fields}>
        <div>
          <dt>{t(DESK_COPY.memoDate)}</dt>
          <dd>{date}</dd>
        </div>
        <div>
          <dt>{t(DESK_COPY.memoTime)}</dt>
          <dd>{time}</dd>
        </div>
      </dl>
    </div>
  )

  // 아래 장 — 늘 밑에 깔린 빈 장. 귀를 들면 보이고, 맨 위 장이 넘어가면 이것만 남았다가 메모장째 사라진다(다시 남기려면 전화기를 다시 연다)
  const next = (
    <div className={m.sheet} data-next>
      {head}
      <div className={m.lines}>
        <p className={m.blank} />
      </div>
      <div className={m.replyRow}>
        <span className={m.label}>{t(DESK_COPY.memoReplyLabel)}</span>
        <span className={m.reply} />
      </div>
      <div className={m.foot} />
    </div>
  )

  const error = typeof state === 'object' ? state.error : null
  return (
    <div className={m.pad} data-gone={state === 'sent' || undefined}>
      <div className={m.binding} aria-hidden />
      <div className={m.stack}>
        {next}
        {state !== 'sent' && (
          <form ref={form} className={m.sheet} onSubmit={(e) => e.preventDefault()} noValidate>
            {head}
            <div className={m.lines}>
              <textarea
                ref={text}
                className={m.text}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value)
                  if (error) setState('idle')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && message.trim()) {
                    e.preventDefault()
                    if (ready()) tear()
                  }
                }}
                placeholder={t(DESK_COPY.msgPlaceholder)}
                aria-label={t(DESK_COPY.msgPlaceholder)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'msg-error' : undefined}
                maxLength={MESSAGE_MAX + 50}
                rows={4}
                required
              />
            </div>
            <div className={m.replyWrap}>
              <label className={m.replyRow}>
                <span className={m.label}>{t(DESK_COPY.memoReplyLabel)}</span>
                <input
                  className={m.reply}
                  value={reply}
                  onChange={(e) => {
                    setReply(e.target.value)
                    setDismissed(false)
                    setPick(0)
                  }}
                  onKeyDown={onReplyKey}
                  onFocus={() => setReplyFocus(true)}
                  onBlur={() => setReplyFocus(false)}
                  placeholder={t(DESK_COPY.memoReplyHint)}
                  aria-label={t(DESK_COPY.msgReply)}
                  maxLength={REPLY_MAX}
                  autoComplete="email"
                  role="combobox"
                  aria-expanded={domains.length > 0}
                  aria-controls="msg-domains"
                  aria-autocomplete="list"
                  aria-activedescendant={domains.length ? `msg-domain-${chosen}` : undefined}
                />
              </label>
              {domains.length > 0 && (
                <ul id="msg-domains" className={m.domains} role="listbox">
                  {domains.map((d, i) => (
                    <li
                      key={d}
                      id={`msg-domain-${i}`}
                      role="option"
                      aria-selected={i === chosen}
                      // 입력 칸의 초점을 뺏지 않는다
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => choose(d)}
                      onPointerEnter={() => setPick(i)}
                    >
                      <span>@</span>
                      {d}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {/* 사람 눈엔 안 보이는 칸 — 채우면 봇 */}
            <input className={m.trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden />
            <div className={m.foot}>
              <p id="msg-error" className={m.error} role="alert">
                {error ? t(ERRORS[error]) : ''}
              </p>
              {/* 귀 옆에 펜으로 적어 둔 말 — 여기를 뜯으면 보내진다. 글씨를 눌러도 한 번에 뜯긴다 */}
              <span className={m.tearHint} aria-hidden data-ready={canTear || undefined} onClick={() => canTear && ready() && tear()}>
                {t(DESK_COPY.memoTearHint)}
                <svg viewBox="0 0 30 22">
                  <path d="M2 5c9-1.5 17 1 22.5 11.5M19.8 15.6l5 2.3.6-5.6" />
                </svg>
              </span>
            </div>
          </form>
        )}
        {/* 넘어가는 귀 — 종이 뒷면. 장보다 넓게 깔아 두고 접힌 모양대로 잘라 보인다 */}
        <div ref={flap} className={m.flap} data-away={state === 'tearing' || state === 'sent' || undefined} aria-hidden>
          <div ref={flapPaper} className={m.flapPaper} />
        </div>
        {/* 잡는 자리 — 오른쪽 아래 귀 */}
        {state !== 'sent' && (
          <button
            type="button"
            className={m.peel}
            aria-label={state === 'sending' ? t(DESK_COPY.msgSending) : t(DESK_COPY.msgSend)}
            aria-disabled={!canTear || undefined}
            data-ready={canTear || undefined}
            onPointerDown={(e) => {
              if (e.button !== 0 || !canTear) return
              e.preventDefault()
              if (ready()) peel.grab(e)
            }}
            onPointerMove={peel.move}
            onPointerUp={() => peel.release() && tear()}
            onPointerCancel={() => peel.release(true)}
            onPointerEnter={() => setHoverEar(true)}
            onPointerLeave={() => setHoverEar(false)}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && canTear) {
                e.preventDefault()
                if (ready()) tear()
              }
            }}
          />
        )}
      </div>
    </div>
  )
}
