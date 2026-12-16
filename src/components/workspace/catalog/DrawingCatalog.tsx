import { useEffect, useRef, useState } from 'react'
import { DESK_COPY } from '@/lib/desk/copy'
import { DownloadIcon } from '../icons'
import { components, drawingRoot } from './product'
import { createViewer, loadModels, type Mode, type View } from './viewer'
import Blueprint from './Blueprint'
import css from './catalog.module.css'

function Downloads({ part, ko }: { part: number; ko: boolean }) {
  const { file, dims } = components[part]
  return (
    <div className={css.spec}>
      <small>{dims.join(' × ')} mm</small>
      <div>
        {(part === 0 ? ['STEP'] : ['STEP', 'STL']).map((format) => (
          <a key={format} download href={drawingRoot + file + '.' + format.toLowerCase()} aria-label={ko ? format + ' 다운로드' : 'Download ' + format}>
            {format}
            <DownloadIcon />
          </a>
        ))}
      </div>
    </div>
  )
}

function useCatalogViewer(view: View, set: React.Dispatch<React.SetStateAction<View>>) {
  const pins = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const viewer = useRef<ReturnType<typeof createViewer> | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    const abort = new AbortController()
    loadModels(abort.signal)
      .then((data) => {
        if (abort.signal.aborted) return
        viewer.current = createViewer(canvas.current!, data, pins.current!, () => set((v) => ({ ...v, playing: false })))
        setStatus('ready')
      })
      .catch(() => {
        if (!abort.signal.aborted) setStatus('error')
      })
    return () => {
      abort.abort()
      viewer.current?.dispose()
    }
  }, [set])
  useEffect(() => {
    if (status === 'ready') viewer.current?.setView(view)
  }, [view, status])
  return { pins, canvas, status }
}

export default function DrawingCatalog({ ko, close }: { ko: boolean; close: () => void }) {
  const label = (kr: string, en: string) => (ko ? kr : en)
  const locale = ko ? 'ko' : 'en'
  const dialog = useRef<HTMLDialogElement>(null)
  const [mumu, setMumu] = useState(false)
  const [pose, setPose] = useState(0)
  const poses = ['open', 'flat', 'profile', 'poses']
  const labels = ko ? ['세움', '매립', '측면', '각도 비교'] : ['Raised', 'Flush', 'Side', 'Angles']
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  async function dismiss() {
    const el = dialog.current
    if (!el || el.dataset.closing) return
    el.dataset.closing = 'true'
    // 네이티브 backdrop과 포커스 잠금은 전환이 끝날 때까지 유지한다.
    await Promise.allSettled(el.getAnimations().map((animation) => animation.finished))
    if (el.open) close()
  }
  const title = DESK_COPY.catalog[locale]
  const header = (
    <header>
      <strong>{title}</strong>
      <button className={css.switcher} onClick={() => setMumu(!mumu)}>
        {mumu ? label('← 정리대', '← R3') : label('무무 →', 'MUMU →')}
      </button>
      <button className={css.circle} aria-label={label('닫기', 'Close')} onClick={dismiss}>
        ×
      </button>
    </header>
  )
  return (
    <dialog
      ref={dialog}
      className={css.book}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        void dismiss()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) void dismiss()
      }}
    >
      {mumu ? (
        <div className={css.sheet}>
          {header}
          <div className={css.title}>
            <h2 lang={locale}>{label('무무', 'MUMU')}</h2>
          </div>
          <div className={css.spec}>{label('도면 · 파일 비공개', 'Private files')}</div>
          <div className={css.viewport}>
            <div role="img" aria-label={labels[pose]} className={css.preview} style={{ backgroundImage: `url(/mumu/${poses[pose]}.webp)` }} />
          </div>
          <div className={css.list}>
            {labels.map((name, i) => (
              <button key={name} aria-pressed={pose === i} onClick={() => setPose(i)}>
                <small aria-hidden="true">0{i + 1}</small>
                {name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <Organizer ko={ko} header={header} />
      )}
    </dialog>
  )
}

function Organizer({ ko, header }: { ko: boolean; header: React.ReactNode }) {
  const label = (kr: string, en: string) => (ko ? kr : en)
  const locale = ko ? 'ko' : 'en'
  const title = DESK_COPY.catalog[locale]
  const names = components.map(({ name }) => name[locale])
  const [desk, organizer] = DESK_COPY.organizer[locale].split(' ')
  const [view, set] = useState<View>(() => ({ exploded: false, mode: 'model', part: 0, side: 0, playing: !matchMedia('(prefers-reduced-motion: reduce)').matches, reset: 0 }))
  const { pins, canvas, status } = useCatalogViewer(view, set)
  const { mode, part, side, playing } = view
  const drawing = mode === 'drawing'
  function select(next: Mode, index: number) {
    set({ exploded: false, mode: next, part: index, side: -1, playing: next === 'model' && !matchMedia('(prefers-reduced-motion: reduce)').matches, reset: view.reset + 1 })
  }
  return (
    <div className={css.sheet} data-mode={mode}>
      {drawing && <Blueprint ko={ko} part={part} side={side} />}
      <div className={css.viewport} hidden={drawing}>
        <canvas ref={canvas} aria-label={names[part]} hidden={status === 'error'} />
        <div ref={pins} className={css.pins} hidden={!view.exploded || status !== 'ready'}>
          {names.slice(1).map((n, i) => (
            <button key={i} title={n} aria-label={ko ? `0${i + 1} ${n} 선택` : `0${i + 1} Select ${n}`} onClick={() => select('model', i + 1)}>
              0{i + 1}
            </button>
          ))}
        </div>
        {status === 'error' && (
          <div role="img" aria-label={title} className={css.preview} style={{ backgroundImage: 'url(' + drawingRoot + (part === 3 ? '03_usb_wedge' : '00_assembly') + '.png)' }} />
        )}
        {status === 'loading' && <span>{label('모델 불러오는 중…', 'Loading model…')}</span>}
        {status === 'error' && <span>{label('3D를 열 수 없어 원본 도면을 표시합니다.', '3D unavailable. Showing the CAD sheet.')}</span>}
      </div>

      {header}
      <div className={css.title}>
        <small>OBJECT　 01　 —　 03 PARTS</small>
        <h2 lang={locale}>
          {desk} <em>{organizer}</em>
        </h2>
        <p>{components[part].description[locale]}</p>
      </div>
      <div className={css.list}>
        {names.map((name, i) => (
          <button key={name} aria-pressed={part === i} onClick={() => select(mode, i)}>
            <small>0{i}</small>
            {name}
          </button>
        ))}
      </div>
      <Downloads part={part} ko={ko} />
      <div className={css.tools}>
        {drawing ? (
          (ko ? ['종합', '정면', '평면', '우측면', '단면 A–A'] : ['Sheet', 'Front', 'Top', 'Right', 'Section A–A']).slice(0, part ? 4 : 5).map((s, i) => (
            <button key={s} aria-pressed={i - 1 === side} onClick={() => set({ ...view, side: i - 1 })}>
              {s}
            </button>
          ))
        ) : (
          <>
            <button disabled={status !== 'ready'} onClick={() => set({ ...view, playing: !playing })}>
              {playing ? label('Ⅱ　일시정지', 'Ⅱ　Pause') : label('▷　자동 회전', '▷　Rotate')}
            </button>
            <button aria-label={label('시점 초기화', 'Reset view')} onClick={() => set({ ...view, exploded: false, reset: view.reset + 1, playing: false })}>
              ↺
            </button>
          </>
        )}
      </div>
      <footer>
        <button aria-pressed={!drawing && !view.exploded} onClick={() => (drawing ? select('model', part) : set({ ...view, exploded: false }))}>
          360°
        </button>
        <button aria-pressed={view.exploded} onClick={() => set({ ...view, part: 0, mode: 'model', reset: view.reset + Number(drawing || part !== 0), exploded: !view.exploded })}>
          {label('분해도', 'Exploded')}
        </button>
        <button aria-pressed={drawing} onClick={() => select('drawing', part)}>
          {label('도면', 'Drawings')}
        </button>
      </footer>
    </div>
  )
}
