'use client'

import { useLocale } from '@/components/LocaleProvider'
import { DESK_COPY } from '@/lib/desk/copy'
import { setTheme, themeBySnapshot, useDeskTheme } from '@/lib/desk/theme'
import { SunMoonGlyph } from './icons'

const SHIFT_MS = 1000
let shiftTimer = 0

/**
 * 낮 · 밤 단추 — 작업실의 창과 같은 값을 바꾼다.
 * 바뀌는 동안만 html 에 desk-theme-shift 를 달아 바탕 · 글자가 창 밖이 저무는 속도로 함께 넘어가게 한다
 * (늘 걸어 두면 호버 같은 짧은 전환까지 느려진다).
 */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useDeskTheme()
  const { t } = useLocale()
  const next = theme === 'light' ? 'dark' : 'light'

  function toggle() {
    setTheme(next)
    if (themeBySnapshot()) return
    const html = document.documentElement
    html.classList.add('desk-theme-shift')
    window.clearTimeout(shiftTimer)
    shiftTimer = window.setTimeout(() => html.classList.remove('desk-theme-shift'), SHIFT_MS)
  }

  return (
    <button
      type="button"
      className={className}
      onClick={toggle}
      // 접근 이름은 보이는 글(Dark/Light)로 시작한다 — 음성 명령으로 보이는 이름을 불러도 눌리게
      aria-label={`${t(next === 'dark' ? DESK_COPY.toDark : DESK_COPY.toLight)} — ${t(next === 'dark' ? DESK_COPY.toDarkLabel : DESK_COPY.toLightLabel)}`}
      title={t(next === 'dark' ? DESK_COPY.toDarkLabel : DESK_COPY.toLightLabel)}
    >
      <SunMoonGlyph />
      <span className="desk-pill__text">{t(next === 'dark' ? DESK_COPY.toDark : DESK_COPY.toLight)}</span>
    </button>
  )
}
