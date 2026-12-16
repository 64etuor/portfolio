'use client'

import { useSyncExternalStore } from 'react'
import { useLocale } from '@/components/LocaleProvider'
import { getBgm } from '@/components/workspace/bgm'
import { DESK_COPY } from '@/lib/desk/copy'

const subscribe = (notify: () => void) => getBgm().subscribe(notify)
const snapshot = () => getBgm().muted

export function BgmMute({ className }: { className: string }) {
  const { t } = useLocale()
  const muted = useSyncExternalStore(subscribe, snapshot, () => false)
  const label = t(muted ? DESK_COPY.unmuteBgm : DESK_COPY.muteBgm)
  return (
    <button type="button" className={className} title={label} aria-label={label} data-bgm-muted={muted} onClick={() => getBgm().toggleMute()}>
      <svg viewBox="0 0 16 16" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M2 6h3l3.5-3v10L5 10H2z" />
        <path d={muted ? 'M11 6l3.5 4M14.5 6L11 10' : 'M11 5.5a4 4 0 0 1 0 5M13 3.5a7 7 0 0 1 0 9'} />
      </svg>
    </button>
  )
}
