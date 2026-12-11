'use client'

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { SITE } from '@content/site'
import { useLocale } from '../LocaleProvider'
import { copy } from '@/i18n/content'
import { sfx, type SfxState } from '@/lib/sfx'

/** Where the film is — drives the sound design. */
export interface FilmBeat {
  act: number
  scene: number
  /** bumps on each PICTURE cut (useSceneBuffer.cutId) */
  cut: number
  ended: boolean
}

interface FilmControlsProps {
  paused: boolean
  onRewind: () => void
  onTogglePause: () => void
  onSkip: () => void
  /** Optional: enables the iris-out SFX (picture cuts, scene cues + score: useFilmSoundCues). */
  beat?: FilmBeat
  /** Film master-clock time (ms) — drives the boot-screen sound intro (centre → dock). */
  filmT?: number
}

const serverState = (): SfxState => 'off'

function isTypingTarget(t: EventTarget | null) {
  const el = t as HTMLElement | null
  return !!el && (el.isContentEditable || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')
}

/** Toggle respecting the 'blocked' state: a click/M while blocked enables, never mutes. */
function toggleSound() {
  if (sfx.state === 'blocked') sfx.prime()
  else sfx.setEnabled(!sfx.enabled)
}

/**
 * FilmControls — on-screen display (bottom-centre, auto-hiding): return home + rewind + play/pause + sound.
 * Also owns the sound toggle, audio pause and the iris-out sound; picture-cut sounds, scene-synced
 * cues and the score are played by useFilmSoundCues off the master clock (cue sheet: soundCues.ts).
 */
export function FilmControls({ paused, onRewind, onTogglePause, onSkip, beat, filmT = Infinity }: FilmControlsProps) {
  const { t } = useLocale()
  const sound = useSyncExternalStore(sfx.subscribe, sfx.getState, serverState)

  const ended = beat?.ended ?? false
  const soundBtnRef = useRef<HTMLButtonElement | null>(null)
  const introDone = filmT >= INTRO_HOLD_MS + INTRO_FLY_MS

  // Prime on mount (sticky activation from the landing click usually allows it);
  // silence everything on unmount (skip home / navigation).
  useEffect(() => {
    sfx.prime()
    return () => {
      sfx.stopAll()
      sfx.setPaused(false)
    }
  }, [])

  // Keyboard: M toggles sound.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyM' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return
      e.preventDefault()
      toggleSound()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // 진짜 플레이어처럼 — 손이 움직이면 깨어나고, 잠시 가만두면 조작판이 사라진다(멈춤 · 끝 · 판 위에 손이 있을 땐 남는다)
  const [awake, setAwake] = useState(true)
  const [hovering, setHovering] = useState(false)
  // 소리 단추가 자리에 내려앉은 뒤에도 잠깐은 보이도록, 인트로가 끝나면 시계를 새로 건다
  useEffect(() => {
    let timer = 0
    const wake = () => {
      setAwake(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setAwake(false), OSD_IDLE_MS)
    }
    wake()
    window.addEventListener('pointermove', wake, { passive: true })
    window.addEventListener('pointerdown', wake, { passive: true })
    window.addEventListener('keydown', wake)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
    }
  }, [introDone])
  const shown = awake || hovering || paused || ended || !introDone

  // 조작판이 잠들면 화면 위 커서도 함께 숨긴다(TV 안에선 홈의 커서를 건드리지 않는다)
  useEffect(() => {
    const root = document.documentElement
    if (shown) delete root.dataset.filmIdle
    else root.dataset.filmIdle = ''
    return () => {
      delete root.dataset.filmIdle
    }
  }, [shown])

  // Film pause ↔ audio pause.
  useEffect(() => {
    sfx.setPaused(paused)
  }, [paused])

  // Ending: the iris-out lands with a soft impact while the score fades (music.ts).
  useEffect(() => {
    if (ended) sfx.play('impact', { gain: 0.42 })
  }, [ended])

  const soundLabel = sound === 'on' ? t(SITE.film.soundMute) : sound === 'off' ? t(SITE.film.soundUnmute) : t(SITE.film.soundEnable)

  return (
    <>
      {/* 화면 속 조작판(아래 가운데) — 어두운 유리 알약. 작업실로 · 되감기 · 재생/멈춤 · 소리 */}
      <div
        className="film-osd"
        role="group"
        aria-label={t(FILM_DECK_LABEL)}
        data-shown={shown ? '' : undefined}
        onPointerEnter={() => setHovering(true)}
        onPointerLeave={() => setHovering(false)}
      >
        {/* 작업실로 — TV 안에선 홈이 제 뒤로 단추를 가진다 */}
        <button type="button" onClick={onSkip} aria-label={t(SITE.film.skip)} title={t(SITE.film.skip)} className="film-osd__btn" data-tv-hide>
          <svg viewBox="0 0 20 20" aria-hidden>
            <path d="M8.5 5 3.5 10l5 5M4 10h12.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <span className="film-osd__sep" data-tv-hide aria-hidden />
        <button type="button" onClick={onRewind} aria-label={t(SITE.film.previous)} title={t(SITE.film.previous)} className="film-osd__btn">
          <svg viewBox="0 0 20 20" aria-hidden>
            <path d="M9.5 5 3 10l6.5 5V5Zm8 0L11 10l6.5 5V5Z" fill="currentColor" />
          </svg>
        </button>
        {/* 재생/멈춤 — 멈춰 있으면 ▶, 도는 중엔 ‖. 두 그림이 겹쳐 있다가 서로 스며든다 */}
        <button
          type="button"
          onClick={onTogglePause}
          aria-label={paused ? t(SITE.film.play) : t(SITE.film.pause)}
          title={paused ? t(SITE.film.play) : t(SITE.film.pause)}
          aria-pressed={!paused}
          className="film-osd__btn film-osd__btn--main"
          data-paused={paused ? '' : undefined}
        >
          <svg viewBox="0 0 20 20" aria-hidden className="film-osd__play">
            <path d="M6.5 4.2v11.6a.6.6 0 0 0 .9.5l9-5.8a.6.6 0 0 0 0-1L7.4 3.7a.6.6 0 0 0-.9.5Z" fill="currentColor" />
          </svg>
          <svg viewBox="0 0 20 20" aria-hidden className="film-osd__pause">
            <rect x="5" y="4" width="3.6" height="12" rx="1" fill="currentColor" />
            <rect x="11.4" y="4" width="3.6" height="12" rx="1" fill="currentColor" />
          </svg>
        </button>
        <button
          type="button"
          onClick={toggleSound}
          aria-label={soundLabel}
          title={soundLabel}
          aria-pressed={sound === 'on'}
          ref={soundBtnRef}
          data-state={sound}
          className={introDone ? 'film-osd__btn film-osd__sound film-ctrl--land' : 'film-osd__btn film-osd__sound film-ctrl--await'}
        >
          <SpeakerIcon state={sound} size={18} />
        </button>
      </div>

      {/* Boot-screen sound intro: a large, centred sound control that — shortly before the
          boot shot ends — shrinks and glides into the OSD's sound button. */}
      {!introDone && <SoundIntro filmT={filmT} sound={sound} targetRef={soundBtnRef} onToggle={toggleSound} />}
    </>
  )
}

const SPEAKER_FADE = 'opacity 0.2s ease'

function SpeakerIcon({ state, size = 15 }: { state: SfxState; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2.5 6h2.2L8 3.3v9.4L4.7 10H2.5z" fill="currentColor" stroke="none" />
      {/* 소리 물결 ⇄ 엑스 — 둘 다 그려 두고 서로 스며 바뀐다 */}
      <g style={{ opacity: state === 'on' ? 1 : 0, transition: SPEAKER_FADE }}>
        <path d="M10.4 6.1a2.6 2.6 0 0 1 0 3.8" />
        <path d="M12.2 4.4a5 5 0 0 1 0 7.2" />
      </g>
      <g style={{ opacity: state === 'on' ? 0 : 1, transition: SPEAKER_FADE }}>
        <path d="M10.6 6.2l3.4 3.6M14 6.2l-3.4 3.6" />
      </g>
    </svg>
  )
}

const FILM_DECK_LABEL = copy('필름 조작', 'Film controls')

/** 마지막 손놀림 뒤 조작판이 남아 있는 시간 */
const OSD_IDLE_MS = 2400

/** Boot-screen sound intro timing (film ms): centred until HOLD, then glides to the dock. */
const INTRO_HOLD_MS = 4500
const INTRO_FLY_MS = 820

const INTRO_COPY = {
  on: copy('사운드 끄기 (M)', 'Mute (M)'),
  off: copy('사운드 켜기 (M)', 'Unmute (M)'),
  blocked: copy('사운드 켜기', 'Sound on'),
} as const

/**
 * Large centred sound control shown over the (quiet) boot shot. At INTRO_HOLD_MS it measures the
 * docked sound button and glides there (FLIP: translate + scale, ease-in-out), fading as it lands,
 * after which the real button pops in (`film-ctrl--land`). Clicking it toggles sound like the dock.
 */
function SoundIntro({ filmT, sound, targetRef, onToggle }: { filmT: number; sound: SfxState; targetRef: RefObject<HTMLButtonElement | null>; onToggle: () => void }) {
  const { t } = useLocale()
  const btnRef = useRef<HTMLButtonElement | null>(null)
  const flying = filmT >= INTRO_HOLD_MS

  useLayoutEffect(() => {
    const el = btnRef.current
    const target = targetRef.current
    if (!el) return
    if (!flying || !target) {
      el.style.transition = ''
      el.style.transform = ''
      el.style.opacity = ''
      return
    }
    const r = el.getBoundingClientRect()
    const tr = target.getBoundingClientRect()
    const dx = tr.left + tr.width / 2 - (r.left + r.width / 2)
    const dy = tr.top + tr.height / 2 - (r.top + r.height / 2)
    const scale = tr.width / r.width
    el.style.transition = `transform ${INTRO_FLY_MS}ms cubic-bezier(.65,0,.25,1), opacity 200ms ease ${INTRO_FLY_MS - 200}ms`
    el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${scale.toFixed(3)})`
    el.style.opacity = '0'
  }, [flying, targetRef])

  const label = t(INTRO_COPY[sound])
  return (
    <div data-tv-hide className={flying ? 'film-sound-intro is-flying' : 'film-sound-intro'}>
      <button ref={btnRef} type="button" onClick={onToggle} aria-label={label} aria-pressed={sound === 'on'} className="film-sound-intro__btn" data-state={sound}>
        <SpeakerIcon state={sound} size={30} />
      </button>
      <p className="film-sound-intro__label" aria-hidden>
        {label}
      </p>
    </div>
  )
}
