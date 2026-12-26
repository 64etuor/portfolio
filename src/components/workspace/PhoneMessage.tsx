'use client'

// 수납장 위 전화기 옆 — 전화 메모장(PHONE MEMO)에 손글씨로 남기는 메시지. 보내기 전에 서버와 같은 잣대(lib/message/filter)로
// 먼저 걸러 까닭을 빨간 펜으로 적어 보여 주고, 보내면 맨 위 장이 절취선을 따라 찢겨 나가고 아래 장에 고맙다는 말이 쓰인다.
// 보이지 않는 칸(website)과 연 뒤 걸린 시간(elapsed)은 봇 거르기용 — 서버가 본다.
// 한글 손글씨(나눔손글씨 펜)는 이 컴포넌트와 함께 늦게 실린다(Workspace 의 dynamic) — 쓰인 글자 조각만 받는다.
import '@fontsource/nanum-pen-script/400.css'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { DESK_COPY } from '@/lib/desk/copy'
import { judge, MESSAGE_MAX, REPLY_MAX } from '@/lib/message/filter'
import m from './PhoneMessage.module.css'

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
/** 찢겨 나가는 시간 — CSS .sheet[data-tear] 와 같다 */
const TEAR_MS = 640

// 메모장 머리의 날짜 · 시각 — 받아 적는 사람이 손으로 채우는 칸. 분이 바뀌기 전엔 같은 글자(같은 값)를 돌려준다
let clock = { min: -1, at: 0 }
const nowMinute = () => {
  const min = Math.floor(Date.now() / 60_000)
  if (min !== clock.min) clock = { min, at: min * 60_000 }
  return clock.at
}
const noSubscribe = () => () => {}

export default function PhoneMessage({ t }: { t: T }) {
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
  const [message, setMessage] = useState('')
  const [reply, setReply] = useState('')
  const [state, setState] = useState<State>('idle')
  const text = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (state !== 'tearing') return
    const id = window.setTimeout(() => setState('sent'), TEAR_MS)
    return () => window.clearTimeout(id)
  }, [state])

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state === 'sending' || state === 'tearing') return
    const v = judge(message)
    if (!v.ok) {
      setState({ error: v.reason })
      text.current?.focus()
      return
    }
    setState('sending')
    const website = (new FormData(e.currentTarget).get('website') as string) || ''
    try {
      const r = await fetch('/api/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, reply, website, elapsed: Date.now() - opened.current }),
      })
      if (r.ok) {
        setState(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'sent' : 'tearing')
        return
      }
      const { error } = (await r.json().catch(() => ({}))) as { error?: string }
      setState({ error: error && error in ERRORS ? (error as keyof typeof ERRORS) : r.status === 429 ? 'rate' : 'fail' })
    } catch {
      setState({ error: 'fail' })
    }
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

  const again = () => {
    opened.current = Date.now()
    setMessage('')
    setReply('')
    setState('idle')
  }

  // 아래 장 — 찢기는 동안 이미 밑에 깔려 있고, 다 찢기면 고맙다는 말이 쓰인다
  const next = (state === 'tearing' || state === 'sent') && (
    <div className={m.sheet} data-next>
      {head}
      <div className={m.lines}>
        <p className={m.thanks} role="status">
          {state === 'sent' && <span>{t(DESK_COPY.msgSent)}</span>}
        </p>
      </div>
      <div className={m.replyRow}>
        <span className={m.label}>{t(DESK_COPY.memoReplyLabel)}</span>
        <span className={m.reply} />
      </div>
      <div className={m.foot}>
        <span />
        {state === 'sent' && (
          <button type="button" className={m.stamp} onClick={again}>
            <span>{t(DESK_COPY.msgAgain)}</span>
          </button>
        )}
      </div>
    </div>
  )

  const error = typeof state === 'object' ? state.error : null
  return (
    <div className={m.pad}>
      <div className={m.binding} aria-hidden />
      <div className={m.stack}>
        {next}
        {state !== 'sent' && (
          <form className={m.sheet} data-tear={state === 'tearing' || undefined} onSubmit={send} noValidate>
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
                placeholder={t(DESK_COPY.msgPlaceholder)}
                aria-label={t(DESK_COPY.msgPlaceholder)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'msg-error' : undefined}
                maxLength={MESSAGE_MAX + 50}
                rows={4}
                required
              />
            </div>
            <label className={m.replyRow}>
              <span className={m.label}>{t(DESK_COPY.memoReplyLabel)}</span>
              <input
                className={m.reply}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder={t(DESK_COPY.memoReplyHint)}
                aria-label={t(DESK_COPY.msgReply)}
                maxLength={REPLY_MAX}
                autoComplete="email"
              />
            </label>
            {/* 사람 눈엔 안 보이는 칸 — 채우면 봇 */}
            <input className={m.trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden />
            <div className={m.foot}>
              <p id="msg-error" className={m.error} role="alert">
                {error ? t(ERRORS[error]) : ''}
              </p>
              <button type="submit" className={m.stamp} disabled={state === 'sending' || state === 'tearing' || !message.trim()}>
                <span>{state === 'sending' ? t(DESK_COPY.msgSending) : t(DESK_COPY.msgSend)}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
