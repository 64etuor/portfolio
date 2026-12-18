import { createSurface, ProductCanvas, type Surface } from './surface'
import Mumu from './Mumu'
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
          <a data-tip="bottom" key={format} download href={drawingRoot + file + '.' + format.toLowerCase()} aria-label={ko ? format + ' 다운로드' : 'Download ' + format}>
            {format}
            <DownloadIcon />
          </a>
        ))}
      </div>
    </div>
  )
}

function useCatalogViewer(surface: Surface, view: View, set: React.Dispatch<React.SetStateAction<View>>) {
  const pins = useRef<HTMLDivElement>(null)
  const viewer = useRef<ReturnType<typeof createViewer> | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    const abort = new AbortController()
    loadModels(abort.signal)
      .then((data) => {
        if (abort.signal.aborted) return
        viewer.current = createViewer(surface, data, pins.current!, () => set((v) => ({ ...v, playing: false })))
        setStatus('ready')
      })
      .catch(() => {
        if (!abort.signal.aborted) setStatus('error')
      })
    return () => {
      abort.abort()
      viewer.current?.dispose()
    }
  }, [set, surface])
  useEffect(() => {
    if (status === 'ready') viewer.current?.setView(view)
  }, [view, status])
  return { pins, status }
}

type CatalogProps = { ko: boolean; initial: 'mumu' | 'organizer' | null; close: () => void }

// 최초 요청 때만 동적으로 마운트한다. 닫으면 제품만 해제하고 작업실을 떠날 때 캔버스를 반납한다.
export default function DrawingCatalog({ ko, initial, close }: CatalogProps) {
  const [surface, setSurface] = useState<Surface | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const canvas = document.createElement('canvas')
    let active: Surface | undefined
    function initialize() {
      if (active) return
      try {
        active = createSurface(canvas)
        setSurface(active)
        setFailed(false)
      } catch {
        setFailed(true)
      }
    }
    function lost(event: Event) {
      event.preventDefault()
      // 복구된 컨텍스트에 이전 GPU 핸들을 넘기지 않도록 손실 시점에 폐기한다.
      active?.dispose()
      active = undefined
      setSurface(null)
      setFailed(true)
    }

    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', initialize)
    const frame = requestAnimationFrame(initialize)
    return () => {
      cancelAnimationFrame(frame)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', initialize)
      active?.dispose(true)
    }
  }, [])
  if (!initial) return null
  if (failed) return <Unavailable ko={ko} close={close} />
  return surface && <CatalogDialog ko={ko} initial={initial} close={close} surface={surface} />
}

function Unavailable({ ko, close }: Pick<CatalogProps, 'ko' | 'close'>) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} onCancel={close}>
      <p>{ko ? '3D 화면을 표시할 수 없습니다.' : '3D view unavailable.'}</p>
      <button onClick={close}>{ko ? '닫기' : 'Close'}</button>
    </dialog>
  )
}

function CatalogDialog({ ko, close, initial, surface }: CatalogProps & { surface: Surface }) {
  const label = (kr: string, en: string) => (ko ? kr : en)
  const locale = ko ? 'ko' : 'en'
  const dialog = useRef<HTMLDialogElement>(null)
  const [product, setProduct] = useState<'organizer' | 'mumu' | 'cat'>(initial ?? 'organizer')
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
      <button className={css.circle} data-tip="left" aria-label={label('닫기', 'Close')} onClick={dismiss}>
        <span aria-hidden>×</span>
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
      <nav className={css.products} aria-label={label('제품 목록', 'Products')}>
        <small>{label('제품 목록', 'PRODUCTS')}</small>
        <button aria-pressed={product === 'organizer'} onClick={() => setProduct('organizer')}>
          <small aria-hidden="true">01</small>
          {DESK_COPY.organizer[locale]}
        </button>
        <button aria-pressed={product === 'mumu'} onClick={() => setProduct('mumu')}>
          <small aria-hidden="true">02</small>
          <span className={css.mumuName}>{DESK_COPY.mumu[locale]}</span>
        </button>
        <button aria-pressed={product === 'cat'} onClick={() => setProduct('cat')}>
          <small aria-hidden="true">03</small>
          <span className={css.mumuName}>{DESK_COPY.mumuCat[locale]}</span>
        </button>
      </nav>
      {product !== 'organizer' ? (
        <div className={css.sheet}>
          {header}
          <Mumu key={product} cat={product === 'cat'} surface={surface} ko={ko} />
        </div>
      ) : (
        <Organizer surface={surface} ko={ko} header={header} />
      )}
    </dialog>
  )
}

function Organizer({ ko, header, surface }: { surface: Surface; ko: boolean; header: React.ReactNode }) {
  const label = (kr: string, en: string) => (ko ? kr : en)
  const locale = ko ? 'ko' : 'en'
  const title = DESK_COPY.catalog[locale]
  const names = components.map(({ name }) => name[locale])
  const [desk, organizer] = DESK_COPY.organizer[locale].split(' ')
  const [view, set] = useState<View>(() => ({ exploded: false, mode: 'model', part: 0, side: 0, playing: !matchMedia('(prefers-reduced-motion: reduce)').matches, reset: 0 }))
  const { pins, status } = useCatalogViewer(surface, view, set)
  const { mode, part, side, playing } = view
  const drawing = mode === 'drawing'
  function select(next: Mode, index: number) {
    set({ exploded: false, mode: next, part: index, side: -1, playing: next === 'model' && !matchMedia('(prefers-reduced-motion: reduce)').matches, reset: view.reset + 1 })
  }
  return (
    <div className={css.sheet} data-mode={mode}>
      {drawing && <Blueprint ko={ko} part={part} side={side} />}
      <div className={css.viewport} hidden={drawing}>
        {status !== 'error' && <ProductCanvas surface={surface} label={names[part]} />}
        <div ref={pins} className={css.pins} hidden={!view.exploded || status !== 'ready'}>
          {names.slice(1).map((n, i) => (
            <button key={i} data-tip="center" aria-label={ko ? `0${i + 1} ${n} 선택` : `0${i + 1} Select ${n}`} onClick={() => select('model', i + 1)}>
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
            <button data-tip="top" aria-label={label('시점 초기화', 'Reset view')} onClick={() => set({ ...view, exploded: false, reset: view.reset + 1, playing: false })}>
              <span aria-hidden>↺</span>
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
