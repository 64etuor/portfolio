'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { SITE } from '@content/site'
import { useLocale } from '@/components/LocaleProvider'
import { LocaleSwitcher } from '@/components/LocaleSwitcher'
import { DESK_COPY } from '@/lib/desk/copy'
import { markReturn } from '@/lib/desk/handoff'
import { DESK_ZONES, type DeskZone } from '@/lib/desk/zones'
import { BackGlyph, ZoneGlyph } from './icons'
import { ThemeToggle } from './ThemeToggle'

/**
 * 페이지 위 막대 — 작업실에서 물건을 들고 왔을 때 화면 맨 위의 한 줄.
 * 작업실 안에서 물건 앞에 섰을 때의 막대(Workspace 의 .bar)와 자리 · 말투가 같아서, 책상에서 페이지로
 * 넘어와도 같은 손잡이가 같은 자리에 있다.
 *
 * 왼쪽: 작업실로 · 지금 든 물건(순번 · 이름 · 방 안의 이름)
 * 오른쪽: 다른 물건 바로 가기(이력서엔 없음) · 이 페이지의 동작 · 낮/밤 · 언어
 */
export function DeskBar({ zone, pathname }: { zone: DeskZone; pathname: string }) {
  const router = useRouter()
  const { t } = useLocale()
  const [leaving, setLeaving] = useState(false)
  const scrolled = useScrolled()

  function back() {
    if (leaving) return
    // 돌아가면 카메라가 이 물건 앞에서 출발해 책상 전체로 물러난다
    markReturn(zone.id)
    setLeaving(true)
    document.documentElement.dataset.deskLeaving = '1'
    window.setTimeout(() => router.push('/'), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260)
  }

  return (
    <header className="desk-bar" data-scrolled={scrolled ? '1' : undefined} data-tv-hide>
      <button type="button" className="desk-pill desk-bar__back" onClick={back} aria-label={t(DESK_COPY.backLabel)}>
        <BackGlyph />
        <span className="desk-pill__text">{t(DESK_COPY.back)}</span>
      </button>

      <p className="desk-bar__where" style={{ ['--zone-tone' as string]: zone.tone }}>
        <span className="desk-bar__index">{zone.index}</span>
        <span className="desk-bar__title">{t(zone.label)}</span>
      </p>

      <div className="desk-bar__right">
        {/* 이력서(종이)는 읽는 데만 집중한다 — 다른 물건으로 가는 줄은 두지 않는다(작업실로 돌아가 고른다) */}
        {zone.id !== 'paper' && (
          <nav className="desk-switch" aria-label={t(DESK_COPY.switcher)}>
            {DESK_ZONES.map((z) => {
              const current = z.id === zone.id
              return (
                <Link
                  key={z.id}
                  href={z.href}
                  className="desk-switch__item"
                  aria-current={current ? 'page' : undefined}
                  aria-label={t(z.label)}
                  title={t(z.label)}
                  style={{ ['--zone-tone' as string]: z.tone }}
                >
                  <ZoneGlyph icon={z.icon} />
                </Link>
              )
            })}
          </nav>
        )}
        {pathname === '/resume' && (
          // 브라우저 인쇄 — 인쇄 CSS 가 막대 · 바탕을 지우고 종이만 남긴다
          <button type="button" className="desk-pill desk-bar__action" onClick={() => window.print()}>
            {t(SITE.chrome.print)}
          </button>
        )}
        <ThemeToggle className="desk-pill desk-bar__theme" />
        <LocaleSwitcher className="desk-bar__locale" />
      </div>
    </header>
  )
}

/** 본문이 막대 밑으로 지나가기 시작하면 막대에 서리 유리를 깐다 */
function useScrolled() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const read = () => setOn(window.scrollY > 6)
    read()
    window.addEventListener('scroll', read, { passive: true })
    return () => window.removeEventListener('scroll', read)
  }, [])
  return on
}
