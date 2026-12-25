'use client'

// 수납장 위 전화기 옆 — 메시지 남기기. 보내기 전에 서버와 같은 잣대(lib/message/filter)로 먼저 걸러 까닭을 바로 보여 준다.
// 보이지 않는 칸(website)과 연 뒤 걸린 시간(elapsed)은 봇 거르기용 — 서버가 본다.
import { useEffect, useRef, useState } from 'react'
import { DESK_COPY } from '@/lib/desk/copy'
import { judge, MESSAGE_MAX, REPLY_MAX } from '@/lib/message/filter'
import styles from './Workspace.module.css'

type T = (c: { ko: string; en: string }) => string
type State = 'idle' | 'sending' | 'sent' | { error: keyof typeof ERRORS }

const ERRORS = {
  short: DESK_COPY.msgShort,
  noise: DESK_COPY.msgNoise,
  links: DESK_COPY.msgLinks,
  long: DESK_COPY.msgLong,
  rate: DESK_COPY.msgRate,
  fail: DESK_COPY.msgFail,
}

export function PhoneMessage({ t }: { t: T }) {
  // 연 때 — 열린 뒤에 잰다(그리는 중엔 시계를 읽지 않는다)
  const opened = useRef(0)
  useEffect(() => {
    opened.current = Date.now()
  }, [])
  const [message, setMessage] = useState('')
  const [reply, setReply] = useState('')
  const [state, setState] = useState<State>('idle')
  const text = useRef<HTMLTextAreaElement>(null)

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state === 'sending') return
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
        setState('sent')
        setMessage('')
        setReply('')
        return
      }
      const { error } = (await r.json().catch(() => ({}))) as { error?: string }
      setState({ error: error && error in ERRORS ? (error as keyof typeof ERRORS) : r.status === 429 ? 'rate' : 'fail' })
    } catch {
      setState({ error: 'fail' })
    }
  }

  if (state === 'sent') {
    return (
      <div className={styles.msgDone}>
        <p className={styles.msgSent} role="status">
          {t(DESK_COPY.msgSent)}
        </p>
        <button
          type="button"
          className={styles.contactBtn}
          onClick={() => {
            opened.current = Date.now()
            setState('idle')
          }}
        >
          {t(DESK_COPY.msgAgain)}
        </button>
      </div>
    )
  }

  const error = typeof state === 'object' ? state.error : null
  return (
    <form className={styles.msgForm} onSubmit={send} noValidate>
      <textarea
        ref={text}
        className={styles.msgText}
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
        className={styles.msgReply}
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        placeholder={t(DESK_COPY.msgReply)}
        aria-label={t(DESK_COPY.msgReply)}
        maxLength={REPLY_MAX}
        autoComplete="email"
      />
      {/* 사람 눈엔 안 보이는 칸 — 채우면 봇 */}
      <input className={styles.msgTrap} name="website" tabIndex={-1} autoComplete="off" aria-hidden />
      <div className={styles.msgRow}>
        <p id="msg-error" className={styles.msgError} role="alert">
          {error ? t(ERRORS[error]) : ''}
        </p>
        <button type="submit" className={styles.contactBtn} data-primary disabled={state === 'sending' || !message.trim()}>
          {state === 'sending' ? t(DESK_COPY.msgSending) : t(DESK_COPY.msgSend)}
        </button>
      </div>
    </form>
  )
}
