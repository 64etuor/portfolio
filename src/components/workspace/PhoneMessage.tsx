'use client'

// 수납장 위 전화기 옆 — 메모지에 손글씨로 남기는 메시지. 보내기 전에 서버와 같은 잣대(lib/message/filter)로 먼저 걸러
// 까닭을 빨간 펜으로 적어 보여 주고, 보내면 맨 위 장이 찢겨 나가고 아래 새 장에 고맙다는 말이 남는다.
// 보이지 않는 칸(website)과 연 뒤 걸린 시간(elapsed)은 봇 거르기용 — 서버가 본다.
// 한글 손글씨(나눔손글씨 펜)는 이 컴포넌트와 함께 늦게 실린다(Workspace 의 dynamic) — 쓰인 글자 조각만 받는다.
import '@fontsource/nanum-pen-script/400.css'
import { useEffect, useRef, useState } from 'react'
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
const TEAR_MS = 560

export default function PhoneMessage({ t }: { t: T }) {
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

  const head = <p className={m.head}>{t(DESK_COPY.contactTitle)}</p>

  if (state === 'sent') {
    return (
      <div className={m.pad}>
        <div className={m.sheet} data-fresh>
          {head}
          <p className={m.thanks} role="status">
            {t(DESK_COPY.msgSent)}
          </p>
          <div className={m.foot}>
            <span />
            <button
              type="button"
              className={m.stamp}
              onClick={() => {
                opened.current = Date.now()
                setMessage('')
                setReply('')
                setState('idle')
              }}
            >
              {t(DESK_COPY.msgAgain)}
            </button>
          </div>
        </div>
      </div>
    )
  }

  const error = typeof state === 'object' ? state.error : null
  return (
    <div className={m.pad}>
      <form className={m.sheet} data-tear={state === 'tearing' || undefined} onSubmit={send} noValidate>
        {head}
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
        <input
          className={m.reply}
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder={t(DESK_COPY.msgReply)}
          aria-label={t(DESK_COPY.msgReply)}
          maxLength={REPLY_MAX}
          autoComplete="email"
        />
        {/* 사람 눈엔 안 보이는 칸 — 채우면 봇 */}
        <input className={m.trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden />
        <div className={m.foot}>
          <p id="msg-error" className={m.error} role="alert">
            {error ? t(ERRORS[error]) : ''}
          </p>
          <button type="submit" className={m.stamp} disabled={state === 'sending' || state === 'tearing' || !message.trim()}>
            {state === 'sending' ? t(DESK_COPY.msgSending) : t(DESK_COPY.msgSend)}
          </button>
        </div>
      </form>
    </div>
  )
}
