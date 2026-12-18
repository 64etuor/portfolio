import { assistants, type Assistant } from './mumuAssistant'
import { useEffect, useRef, useState } from 'react'
import { switches, type SwitchId } from './mumuSwitch'
import css from './catalog.module.css'

const finishes = [
  ['#0e0f12', '블랙', 'Black'],
  ['#eae0c9', '아이보리', 'Ivory'],
] as const
function usePreference<T extends string>(key: string, options: readonly T[], apply: (value: T, preview?: boolean) => void) {
  const [value, select] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key)
      return options.find((option) => option === saved) ?? options[0]
    } catch {
      return options[0]
    }
  })
  const current = useRef(value)
  // 복원할 때는 소리를 내지 않고 직접 선택할 때만 사용자 제스처 안에서 재생한다.
  useEffect(() => apply(current.current), [apply])
  return [
    value,
    (next: T) => {
      current.current = next
      select(next)
      apply(next, true)
      try {
        localStorage.setItem(key, next)
      } catch {
        /* 현재 뷰에서만 유지 */
      }
    },
  ] as const
}
const providers = Object.keys(assistants) as Assistant[]
const switchIds = switches.map((s) => s.id)
const colors = finishes.map((f) => f[0])
export default function MumuOptions({
  cat,
  ko,
  choose,
  paint,
  setAssistant,
}: {
  cat: boolean
  ko: boolean
  choose: (id: SwitchId, preview?: boolean) => void
  paint: (hex: string) => void
  setAssistant: (name: Assistant) => void
}) {
  const [assistant, selectAssistant] = usePreference('pf-mumu-assistant', providers, setAssistant)
  const [color, setColor] = usePreference(cat ? 'pf-mumu-cat-housing' : 'pf-mumu-housing', cat ? [...colors].reverse() : colors, paint)
  const [selected, setSelected] = usePreference('pf-mumu-switch', switchIds, choose)
  const [open, setOpen] = useState<'switch' | 'housing' | 'assistant' | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  function toggle(panel: NonNullable<typeof open>, button: HTMLButtonElement) {
    trigger.current = button
    setOpen(panel === open ? null : panel)
  }
  const locale = ko ? 'ko' : 'en'
  useEffect(() => {
    if (!open) return
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(null)
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      e.preventDefault()
      setOpen(null)
      trigger.current?.focus()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  return (
    <div ref={root} className={css.options}>
      <button className={css.switchTrigger} aria-expanded={open === 'switch'} onClick={(e) => toggle('switch', e.currentTarget)}>
        {ko ? '축 선택' : 'Switches'} <span aria-hidden>{open === 'switch' ? '▴' : '▾'}</span>
      </button>
      <button className={css.switchTrigger} aria-expanded={open === 'housing'} onClick={(e) => toggle('housing', e.currentTarget)}>
        <span className={css.swatch} style={{ background: color }} aria-hidden />
        {ko ? '하우징 색상' : 'Housing'}
      </button>
      <button className={css.switchTrigger} aria-expanded={open === 'assistant'} onClick={(e) => toggle('assistant', e.currentTarget)}>
        <span className={css.swatch} style={{ background: assistants[assistant].accent }} aria-hidden />
        AI
      </button>
      {open === 'assistant' && (
        <div className={css.switchPanel} role="group" aria-label={ko ? 'AI 버튼' : 'AI button'}>
          <strong>{ko ? 'AI 버튼' : 'AI button'}</strong>
          <p>{ko ? '키캡과 듣기 파형이 바뀝니다.' : 'Changes the keycap and listening wave.'}</p>
          {providers.map((name) => (
            <button
              key={name}
              aria-pressed={name === assistant}
              onClick={() => {
                selectAssistant(name)
                setOpen(null)
                trigger.current?.focus()
              }}
            >
              <span className={css.swatch} style={{ background: assistants[name].accent }} aria-hidden />
              {name}
            </button>
          ))}
        </div>
      )}
      {open === 'housing' && (
        <div className={css.switchPanel} role="group" aria-label={ko ? '하우징 색상' : 'Housing'}>
          {finishes.map(([hex, kr, en]) => (
            <button
              key={hex}
              aria-pressed={color === hex}
              onClick={() => {
                setColor(hex)
                setOpen(null)
                trigger.current?.focus()
              }}
            >
              <span className={css.swatch} style={{ background: hex }} aria-hidden />
              {ko ? kr : en}
            </button>
          ))}
        </div>
      )}
      {open === 'switch' && (
        <div className={css.switchPanel} role="group" aria-label={ko ? '축 선택' : 'Choose a switch'}>
          <strong>{ko ? assistant + ' · 키보드 버튼' : assistant + ' & keyboard buttons'}</strong>
          <p>{ko ? '선택하면 소리가 재생됩니다.' : 'Select a switch to hear it.'}</p>
          {switches.map((s) => (
            <button
              key={s.id}
              aria-pressed={selected === s.id}
              onClick={() => {
                setSelected(s.id)
              }}
            >
              <span aria-hidden>{selected === s.id ? '✓' : '▶'}</span>
              {s[locale]}
              {s.id === 'salt-style' && <small>{ko ? '적축 가공' : 'Edited Red'}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
