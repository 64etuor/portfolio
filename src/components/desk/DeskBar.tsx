'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { SITE } from '@content/site'
import { useLocale } from '@/components/LocaleProvider'
import { LocaleSwitcher } from '@/components/LocaleSwitcher'
import { DESK_COPY } from '@/lib/desk/copy'
import { markReturn } from '@/lib/desk/handoff'
import { freezePage } from '@/lib/desk/page-handoff'
import { reducedMotion } from '@/lib/motion'
import type { DeskZone } from '@/lib/desk/zones'
import { BackGlyph, PrintGlyph } from './icons'
import { BgmMute } from './BgmMute'
import { ThemeToggle } from './ThemeToggle'
import { getBgm } from '@/components/workspace/bgm'

/**
 * 페이지 위 막대 — 작업실에서 물건을 들고 왔을 때 화면 맨 위의 한 줄.
 * 작업실 안에서 물건 앞에 섰을 때의 막대(Workspace 의 .bar)와 자리 · 말투가 같아서, 책상에서 페이지로
 * 넘어와도 같은 손잡이가 같은 자리에 있다.
 *
 * 왼쪽: 작업실로 · 지금 든 물건(순번 · 이름 · 방 안의 이름)
 * 오른쪽: 이 페이지의 동작 · 음소거 · 낮/밤 · 언어 — 다른 물건으로 바로 가는 줄은 두지 않는다(작업실로 돌아가 고른다)
 */
export function DeskBar({ zone, pathname }: { zone: DeskZone; pathname: string }) {
  const router = useRouter()
  const { t } = useLocale()
  const [leaving, setLeaving] = useState(false)
  const scrolled = useScrolled()
  const scene = zone.id === 'board' && pathname.startsWith('/s/')

  function back() {
    if (leaving) return
    if (scene) return router.replace('/#scenes', { scroll: false })
    // 돌아가면 카메라가 이 물건 앞에서 출발해 책상 전체로 물러난다. 작업실이 서는 동안은 이 페이지를 그대로 얹어 두었다가
    // 3D 가 다 서면 걷는다 — 빈 바탕이 끼지 않고 페이지가 곧장 물러나는 물건이 된다
    markReturn(zone.id)
    setLeaving(true)
    if (!reducedMotion()) freezePage()
    router.push('/')
  }

  return (
    <header className="desk-bar" data-scrolled={scrolled ? '1' : undefined} data-tv-hide>
      <button type="button" className="desk-pill desk-bar__back" onClick={back} aria-label={t(scene ? DESK_COPY.scenesBack : DESK_COPY.backLabel)}>
        <BackGlyph />
        <span className="desk-pill__text">{t(scene ? DESK_COPY.scenesBack : DESK_COPY.back)}</span>
      </button>

      <p className="desk-bar__where" style={{ ['--zone-tone' as string]: zone.tone }}>
        <span className="desk-bar__index" aria-hidden />
        <span className="desk-bar__title">{t(zone.label)}</span>
      </p>

      <div className="desk-bar__right">
        {pathname === '/resume' && (
          // 브라우저 인쇄 — 인쇄 CSS 가 막대 · 바탕을 지우고 종이만 남긴다. 낮 · 밤처럼 글 없이 인쇄기 아이콘만
          <button type="button" className="desk-pill desk-bar__action" onClick={() => window.print()} aria-label={t(SITE.chrome.print)} title={t(SITE.chrome.print)}>
            <PrintGlyph />
          </button>
        )}
        <MusicPill />
        <BgmMute className="desk-pill desk-bar__mute" />
        <ThemeToggle className="desk-pill desk-bar__theme" />
        <LocaleSwitcher className="desk-bar__locale" />
      </div>
    </header>
  )
}

const subscribeBgm = (f: () => void) => getBgm().subscribe(f)
const bgmPlaying = () => getBgm().playing

/** 작업실 턴테이블에서 튼 음악이 흐르는 동안 — 출렁이는 막대 셋 · 「음악 끄기」. 누르면 바늘을 든 것처럼 사그라든다 */
function MusicPill() {
  const { t } = useLocale()
  const playing = useSyncExternalStore(subscribeBgm, bgmPlaying, () => false)
  if (!playing) return null
  return (
    <button type="button" className="desk-pill desk-bar__music" onClick={() => getBgm().lift()} aria-label={t(DESK_COPY.musicStop)}>
      <span className="desk-eq" aria-hidden>
        <i />
        <i />
        <i />
      </span>
      <span className="desk-pill__text">{t(DESK_COPY.musicStop)}</span>
    </button>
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
