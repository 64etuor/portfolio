import { useMediaQuery } from 'usehooks-ts'
import css from './catalog.module.css'

import { components, drawingRoot } from './product'
import { DESK_COPY } from '@/lib/desk/copy'
const names = ['FRONT', 'TOP', 'RIGHT', 'SECTION  A–A', 'ISOMETRIC']

function Dimension({ length, value }: { length: number; value: number }) {
  return (
    <g fill="#ffde99" stroke="#ffde99" strokeWidth=".8">
      <path d={`M0 -3V-24 M${length} -3V-24 M0 -18H${length}`} />
      <path d={`M0 -18l7 -2v4Z M${length} -18l-7 -2v4Z`} />
      <text x={length / 2} y="-23" textAnchor="middle" stroke="none" fontSize="12">
        {value}
      </text>
    </g>
  )
}

type Props = { part: number; side: number; ko: boolean }
function Projection({ part, side, dims, cx, cy, scale }: { part: number; side: number; dims: number[]; cx: number; cy: number; scale: number }) {
  const [w, d, h] = dims
  const width = side >= 2 ? d : w,
    height = side === 1 ? d : h
  const x = width * scale,
    y = height * scale
  const image = side === 3 ? 4 : side === 4 ? 3 : side
  if (side === 4)
    return (
      <g transform={`translate(${cx} ${cy})`}>
        <image href={`${drawingRoot}lines/${part}-${image}.svg`} x="-102" y="-74" width="204" height="148" />
        <text x="0" y="91" textAnchor="middle">
          {names[side]}
        </text>
      </g>
    )
  return (
    <g transform={`translate(${cx - x / 2} ${cy - y / 2})`}>
      <image href={`${drawingRoot}lines/${part}-${image}.svg`} x={-0.45 * scale} y={-0.45 * scale} width={x + 0.9 * scale} height={y + 0.9 * scale} preserveAspectRatio="none" />
      <path stroke="#96d9fa" opacity=".7" strokeWidth=".85" strokeDasharray="12 3 2 3" d={`M-10 ${y / 2}h${x + 20} M${x / 2} -10v${y + 20}`} />
      <Dimension value={width} length={x} />
      <g transform={`translate(0 ${y}) rotate(-90)`}>
        <Dimension value={height} length={y} />
      </g>
      <text x={x / 2} y={y + 18} textAnchor="middle">
        {names[side]}
      </text>
      {part === 0 && side === 1 && (
        <g transform={`translate(${x / 2 + 2 * scale} 0)`} fill="#ffde99">
          <path d={`M0 -8V${y + 8}`} stroke="#ffde99" strokeDasharray="9 2 2 2" />
          <path d={`M0 -7l8 -3v6Z M0 ${y + 7}l8 -3v6Z`} />
          <text x="12" y="-4">
            A
          </text>
          <text x="12" y={y + 10}>
            A
          </text>
        </g>
      )}
    </g>
  )
}

export default function Blueprint({ part, side, ko }: Props) {
  const { dims, info, name } = components[part]
  const sheet = name.en.toUpperCase()
  const product = DESK_COPY.organizer[ko ? 'ko' : 'en'].toUpperCase()
  const multi = side === -1
  const [w, d, h] = dims
  const narrow = useMediaQuery('(max-width: 730px) and (orientation:portrait)')
  const scale = Math.min(261 / w, 225 / (d + h))
  const viewWidth = side >= 2 ? d : w,
    viewHeight = side === 1 ? d : h
  const singleScale = Math.min((narrow ? 308 : 530) / viewWidth, 248 / viewHeight)
  const title = side === 3 ? 'A–A' : sheet
  return (
    <div className={css.blueprint}>
      <svg role="img" aria-label={title} viewBox={narrow ? '0 0 420 474' : '0 0 804 408'} fill="#c4e4f4" fontFamily="monospace" fontSize="11" letterSpacing=".9">
        {narrow ? (
          <g>
            <path stroke="#aed6ef" fill="none" d="M6 6H414V468H6ZM6 417H414M316 417V468" />
            {multi ? (
              <>
                <Projection part={part} dims={dims} side={1} cx={144} cy={87} scale={scale * 0.87} />
                <Projection part={part} dims={dims} side={0} cx={144} cy={254} scale={scale * 0.87} />
                <Projection part={part} dims={dims} side={2} cx={339} cy={254} scale={scale * 0.87} />
                <g transform="translate(339 81) scale(.62)">
                  <Projection part={part} dims={dims} side={4} cx={0} cy={0} scale={1} />
                </g>
                <text x="33" y="385">
                  {info}
                </text>
              </>
            ) : (
              <>
                <Projection part={part} dims={dims} side={side} cx={210} cy={216} scale={singleScale} />
                <text x="210" y="389" textAnchor="middle">
                  {side === 3 ? 'A–A   /   USB-A   12.5 mm' : info}
                </text>
              </>
            )}
            <text x="19" y="438">
              {product}
            </text>
            <text x="19" y="456">
              {sheet}
            </text>
            <text x="329" y="438">
              DO–0{part}
            </text>
            <text x="329" y="456">
              R3 / mm
            </text>
          </g>
        ) : (
          <>
            <g stroke="#aed6ef" fill="none" strokeWidth=".8">
              <rect x="6" y="6" width="792" height="396" />
              <path d="M6 358H798M420 358V402M628 358V402M699 358V402M748 358V402" />
              {Array.from({ length: 11 }, (_, i) => (
                <path key={i} d={`M${72 + i * 66} 6v5M${72 + i * 66} 402v-5`} />
              ))}
              {Array.from({ length: 5 }, (_, i) => (
                <path key={i} d={`M6 ${66 + i * 60}h5M798 ${66 + i * 60}h-5`} />
              ))}
            </g>
            {multi ? (
              <>
                <Projection part={part} dims={dims} side={1} cx={219} cy={96} scale={scale} />
                <Projection part={part} dims={dims} side={0} cx={219} cy={266} scale={scale} />
                <Projection part={part} dims={dims} side={2} cx={477} cy={266} scale={scale} />
                <Projection part={part} dims={dims} side={4} cx={645} cy={109} scale={scale} />
                <text x="413" y="48" fill="#80b6d2">
                  DO–0{part}
                </text>
                <text x="413" y="66" fill="#80b6d2">
                  REV. 03
                </text>
              </>
            ) : (
              <Projection part={part} dims={dims} side={side} cx={402} cy={187} scale={singleScale} />
            )}
            {side === 3 && (
              <g fill="#ffde99">
                <path fill="none" stroke="#ffde99" d="M352 158L260 110H93M399 221L533 173H694M353 222L269 289H95" />
                <text x="93" y="102">
                  USB-A　DEPTH 12.5
                </text>
                <text x="543" y="165">
                  10 × 10　PEG
                </text>
                <text x="95" y="281">
                  45°　BASE
                </text>
              </g>
            )}
            <g fill="#91bad2" fontSize="9">
              <text x="19" y="373">
                PROJECT　 /　{product}
              </text>
              <text x="435" y="373">
                COMPONENT
              </text>
              <text x="638" y="373">
                UNITS
              </text>
              <text x="709" y="373">
                REV
              </text>
              <text x="756" y="373">
                DWG
              </text>
            </g>
            <g fontSize="13" fill="#f4faff">
              <text x="19" y="391">
                {info}
              </text>
              <text x="435" y="391">
                {sheet}
              </text>
              <text x="638" y="391">
                mm
              </text>
              <text x="709" y="391">
                03
              </text>
              <text x="756" y="391">
                0{part}
              </text>
            </g>
          </>
        )}
      </svg>
      {!multi && (
        <small>
          {viewWidth} mm × {viewHeight} mm
        </small>
      )}
    </div>
  )
}
