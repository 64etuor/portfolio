// 명함(연락 카드) — 연락 길 · 아이콘 · vCard 저장
import { useRef, useState } from 'react'
import styles from './Workspace.module.css'
import { DownloadIcon } from './icons'
import { PROFILE } from '@content/index'
import { DESK_COPY } from '@/lib/desk/copy'

const cardNameEn = 'David Park'

/** 명함의 연락 길 — 링크드인은 주소가 있을 때만 */
const CARD_LINKS: { id: 'email' | 'github' | 'blog' | 'linkedin'; href: string; text: string }[] = [
  { id: 'email' as const, href: `mailto:${PROFILE.contact.email}`, text: PROFILE.contact.email },
  { id: 'github' as const, href: PROFILE.contact.github, text: PROFILE.contact.github.replace(/^https?:\/\//, '') },
  ...(PROFILE.contact.blog ? [{ id: 'blog' as const, href: PROFILE.contact.blog, text: PROFILE.contact.blog.replace(/^https?:\/\//, '') }] : []),
  ...(PROFILE.contact.linkedin
    ? [{ id: 'linkedin' as const, href: PROFILE.contact.linkedin, text: PROFILE.contact.linkedin.replace(/^https?:\/\/(www\.)?linkedin\.com\//, '').replace(/\/$/, '') }]
    : []),
]

/** 연락처 저장 — vCard(.vcf) 한 장을 내려받는다(휴대폰 · 메일 앱이 바로 연락처로 넣는다) */
function saveVcard(ko: boolean) {
  const { identity: id, contact: c } = PROFILE
  const esc = (v: string) => v.replace(/[\\,;]/g, (m) => `\\${m}`)
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${esc(ko ? id.name : cardNameEn)}`,
    `N:${esc(cardNameEn.split(' ').slice(1).join(' '))};${esc(cardNameEn.split(' ')[0])};;;`,
    `TITLE:${esc(DESK_COPY.cardRole[ko ? 'ko' : 'en'])}`,
    `EMAIL;TYPE=INTERNET:${c.email}`,
    ...(c.url ? [`URL:${c.url}`] : []),
    `URL:${c.github}`,
    ...(c.blog ? [`URL:${c.blog}`] : []),
    ...(c.linkedin ? [`URL:${c.linkedin}`] : []),
    'END:VCARD',
  ]
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'david-park.vcf'
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const channels = { email: 'Email', github: 'GitHub', blog: 'Blog', linkedin: 'LinkedIn' }

const CARD_ICON: Record<(typeof CARD_LINKS)[number]['id'], string> = {
  email: 'M2.5 4.5h11v7h-11zM2.8 4.8 8 9l5.2-4.2',
  github:
    'M6 13c-3 .9-3-1.5-4.2-1.8M10 14.5v-2.3c0-.7.1-1-.4-1.4 1.6-.2 3.4-.8 3.4-3.6a2.8 2.8 0 0 0-.8-1.9 2.6 2.6 0 0 0 0-1.9s-.6-.2-2 .7a6.9 6.9 0 0 0-3.6 0c-1.4-.9-2-.7-2-.7a2.6 2.6 0 0 0 0 1.9 2.8 2.8 0 0 0-.8 1.9c0 2.8 1.8 3.4 3.4 3.6-.4.4-.5.8-.4 1.4v2.3',
  blog: 'M3 13l1-3.5L10.5 3l2.5 2.5L6.5 12zM9 4.5l2.5 2.5',
  linkedin: 'M3.5 6.5v6M3.5 3.6v.1M6.5 12.5v-6M6.5 9a2.5 2.5 0 0 1 5 0v3.5',
}
function CardIcon({ id }: { id: keyof typeof CARD_ICON }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden>
      <path d={CARD_ICON[id]} />
    </svg>
  )
}

export function BusinessCard({ ko }: { ko: boolean }) {
  const [back, setBack] = useState(false)
  const locale = ko ? 'ko' : 'en'
  const { identity, contact } = PROFILE
  const frontButton = useRef<HTMLButtonElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  const flip = (reverse: boolean) => (
    <button
      type="button"
      ref={reverse ? backButton : frontButton}
      className={styles.flip}
      aria-label={(reverse ? DESK_COPY.cardFront : DESK_COPY.cardBack)[locale]}
      title={(reverse ? DESK_COPY.cardFront : DESK_COPY.cardBack)[locale]}
      onClick={() => {
        setBack(!reverse)
        requestAnimationFrame(() => (reverse ? frontButton : backButton).current?.focus({ preventScroll: true }))
      }}
    >
      <svg viewBox="0 0 20 20" aria-hidden>
        <path d="M3 11V4h14v7M5 14c2 3 10 3 12-1M5 18v-4h4" />
      </svg>
      {(reverse ? DESK_COPY.cardFront : DESK_COPY.cardBack)[locale]}
    </button>
  )
  return (
    <div className={styles.sheet} data-back={back}>
      <div className={styles.face} inert={back}>
        <p className={styles.cardName}>
          <span lang="en">{cardNameEn}</span>
          <span lang="ko">{identity.name}</span>
        </p>
        <p className={styles.poem} lang="en">
          Like a poem.
        </p>
        {contact.url && (
          <a className={styles.frontSite} href={contact.url} target="_blank" rel="noopener noreferrer">
            {contact.url.replace(/^https?:\/\//, '')}
          </a>
        )}
        {flip(false)}
      </div>
      <div className={`${styles.face} ${styles.back}`} inert={!back}>
        <div className={styles.byline}>
          <span>{ko ? identity.name : cardNameEn}</span>
          {DESK_COPY.cardRole[locale]}
        </div>
        <ul className={styles.links}>
          {CARD_LINKS.map(({ id, href, text }) => (
            <li key={id}>
              <a href={href} aria-label={`${channels[id]} ${text}`} title={channels[id]} target={id === 'email' ? undefined : '_blank'} rel="noopener noreferrer">
                <CardIcon id={id} />
                {text}
              </a>
            </li>
          ))}
        </ul>
        <button type="button" className={styles.save} aria-label={DESK_COPY.cardSave[locale]} title={DESK_COPY.cardSave[locale]} onClick={() => saveVcard(ko)}>
          <DownloadIcon />
          {ko ? '다운로드' : 'Download'}
        </button>
        {flip(true)}
      </div>
    </div>
  )
}
