'use client'

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type RefObject } from 'react'
import { SITE } from '@content/site'
import { useLocale } from '../LocaleProvider'
import { copy } from '@/i18n/content'
import { sfx, type SfxState } from '@/lib/sfx'
import { isInTv, TV_CMD, type TvCommand } from '@/lib/tv-embed'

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
 * FilmControls — rewind + play/pause + sound (bottom-right) and immediate return home (top-right).
 * Also owns the sound toggle, audio pause and the iris-out sound; picture-cut sounds, scene-synced
 * cues and the score are played by useFilmSoundCues off the master clock (cue sheet: soundCues.ts).
 */
export function FilmControls({ paused, onRewind, onTogglePause, onSkip, beat, filmT = Infinity }: FilmControlsProps) {
  const { t, locale, setLocale } = useLocale()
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

  // Inside the home's TV the volume knob is the sound control: 0 mutes, anything above sets the level.
  useEffect(() => {
    if (!isInTv()) return
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return
      const data = e.data as TvCommand | null
      if (data?.type !== TV_CMD || data.cmd !== 'volume') return
      if (data.v <= 0.001) {
        if (sfx.enabled) sfx.setEnabled(false)
        return
      }
      sfx.setVolume(data.v)
      if (!sfx.enabled) sfx.setEnabled(true)
      else if (sfx.state === 'blocked') sfx.prime()
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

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
      {/* 조작판(오른쪽 아래) — 작업실 컴퓨터 턱과 같은 말: 되감기 · 재생은 누르는 키(재생 키는 도는 동안 눌린 채
          걸려 윗머리 등이 켜진다), 소리는 돌리는 다이얼, 옆엔 상태 등. 언어는 작은 키 두 개. */}
      <div data-tv-hide className="film-deck" role="group" aria-label={t(FILM_DECK_LABEL)}>
        <div className="film-deck__well">
          <button type="button" onClick={onRewind} aria-label={t(SITE.film.previous)} className="film-key" data-label="REW">
            <svg viewBox="0 0 20 12" aria-hidden>
              <path d="M9 1 2 6l7 5V1Zm9 0-7 5 7 5V1Z" fill="currentColor" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            aria-label={paused ? t(SITE.film.play) : t(SITE.film.pause)}
            aria-pressed={!paused}
            className="film-key"
            data-label="PLAY"
            data-latched={paused ? undefined : ''}
          >
            <span className="film-key__lamp" aria-hidden />
            <svg viewBox="0 0 20 12" aria-hidden>
              <path d="M2 1v10l7-5-7-5Zm10 0h2.4v10H12zm4.6 0H19v10h-2.4z" fill="currentColor" />
            </svg>
          </button>
        </div>
        <button
          type="button"
          onClick={toggleSound}
          aria-label={soundLabel}
          title={soundLabel}
          aria-pressed={sound === 'on'}
          ref={soundBtnRef}
          data-label="VOL"
          data-state={sound}
          className={introDone ? 'film-dial film-ctrl--land' : 'film-dial film-ctrl--await'}
        >
          <span className="film-dial__cap" aria-hidden />
        </button>
        <span className="film-deck__led" data-state={ended ? 'off' : paused ? 'pause' : 'on'} aria-hidden />
        {/* 언어(KO/EN) — /film 에는 사이트 막대가 없으므로 필름이 제 스위치를 갖는다. 도중에 바꿔도 안전하다
            (시간은 언어와 무관한 주 시계가 쥐고, 장면은 글자만 다시 그린다). */}
        <div className="film-deck__lang" role="group" aria-label={t(SITE.locale.label)}>
          {(['ko', 'en'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setLocale(option)}
              aria-pressed={locale === option}
              aria-label={`${option.toUpperCase()} — ${option === 'ko' ? t(SITE.locale.korean) : t(SITE.locale.english)}`}
              className="film-key film-key--small"
            >
              {option.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Boot-screen sound intro: a large, centred sound control that — shortly before the
          boot shot ends — shrinks and glides into the bottom-right sound button. */}
      {!introDone && (
        <SoundIntro filmT={filmT} sound={sound} targetRef={soundBtnRef} onToggle={toggleSound} />
      )}

      {/* 작업실로 바로 돌아가기(왼쪽 위 — 다른 페이지의 「← 작업실」과 같은 자리) */}
      <button
        data-tv-hide
        onClick={onSkip}
        className="film-skip"
        style={{ position: 'absolute', top: 'max(16px, env(safe-area-inset-top))', left: 'max(16px, env(safe-area-inset-left))', zIndex: 50 }}
      >
        {t(SITE.film.skip)}
      </button>
    </>
  )
}

function SpeakerIcon({ state, size = 15 }: { state: SfxState; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2.5 6h2.2L8 3.3v9.4L4.7 10H2.5z" fill="currentColor" stroke="none" />
      {state === 'on' ? (
        <>
          <path d="M10.4 6.1a2.6 2.6 0 0 1 0 3.8" />
          <path d="M12.2 4.4a5 5 0 0 1 0 7.2" />
        </>
      ) : (
        <path d="M10.6 6.2l3.4 3.6M14 6.2l-3.4 3.6" />
      )}
    </svg>
  )
}

const FILM_DECK_LABEL = copy('필름 조작', 'Film controls')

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
function SoundIntro({
  filmT,
  sound,
  targetRef,
  onToggle,
}: {
  filmT: number
  sound: SfxState
  targetRef: RefObject<HTMLButtonElement | null>
  onToggle: () => void
}) {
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
      <button
        ref={btnRef}
        type="button"
        onClick={onToggle}
        aria-label={label}
        aria-pressed={sound === 'on'}
        className="film-sound-intro__btn"
        data-state={sound}
      >
        <SpeakerIcon state={sound} size={30} />
      </button>
      <p className="film-sound-intro__label" aria-hidden>
        {label}
      </p>
    </div>
  )
}
