import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Note } from '@renderer/components/ui/Panel'
import { TOOL_BUTTON } from '@renderer/components/ui/buttons'
import { readStored, writeStored } from '@renderer/hooks/use-local-storage'
import { cssColor, hexToRgb01, readableInk, type Rgb01 } from '@renderer/lib/color-theory'
import {
  COMPOSITION_HEIGHT,
  MAX_SQUARE,
  MIN_SQUARE,
  MOVE_STEP,
  SIZE_STEP,
  bringToFront,
  defaultComposition,
  moveSquare,
  resizeSquare,
  sanitizeComposition,
  sendToBack,
  setGround,
  surfaceShares,
  type Composition,
} from './composition'

/** Compositions are remembered per palette (and per list of colours), the most recent ones only. */
export const COMPOSITIONS_KEY = 'color:library:compositions'
const KEEP = 60
const W = 400
const H = W * COMPOSITION_HEIGHT

type Stored = Record<string, { readonly colors: string; readonly layout: unknown }>
const isRecord = (v: unknown): v is Stored => typeof v === 'object' && v !== null && !Array.isArray(v)

function load(id: string, colors: readonly string[]): Composition {
  const entry = readStored(COMPOSITIONS_KEY, {}, isRecord)[id]
  return entry?.colors === colors.join()
    ? sanitizeComposition(entry.layout, colors.length)
    : defaultComposition(colors.length)
}

function save(id: string, colors: readonly string[], layout: Composition): void {
  const others = Object.entries(readStored(COMPOSITIONS_KEY, {}, isRecord)).filter(([key]) => key !== id)
  const kept = others.slice(-(KEEP - 1))
  writeStored(COMPOSITIONS_KEY, Object.fromEntries([...kept, [id, { colors: colors.join(), layout }]]))
}

interface Drag {
  readonly k: number
  readonly mode: 'move' | 'resize'
  readonly startX: number
  readonly startY: number
  readonly start: Composition
}

interface CompositionEditorProps {
  /** Palette id: each palette keeps its own composition. */
  readonly id: string
  readonly name: string
  readonly colors: readonly string[]
  readonly shown: (c: Rgb01) => Rgb01
}

/**
 * The palette's colours set out freely: one as the ground, the others as squares to drag, resize and put
 * in front or behind; the share of surface each one takes is shown below (contrast of extension).
 */
export function CompositionEditor({ id, name, colors, shown }: CompositionEditorProps) {
  const { t } = useTranslation()
  const [layout, setLayout] = useState(() => load(id, colors))
  const [active, setActive] = useState<number | null>(null)
  const drag = useRef<Drag | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  const sizeId = useId()

  useEffect(() => save(id, colors, layout), [id, colors, layout])

  const fill = (i: number) => cssColor(shown(hexToRgb01(colors[i] ?? '#808080')))
  const shares = surfaceShares(layout, colors.length)
  const selected = active === null ? null : layout.squares[active]

  /** Pointer position in canvas units (fractions of the width). */
  const units = (e: PointerEvent) => {
    const box = svg.current?.getBoundingClientRect()
    const width = box && box.width > 0 ? box.width : W
    return { x: e.clientX / width, y: e.clientY / width }
  }
  const startDrag = (e: PointerEvent<SVGElement>, k: number, mode: Drag['mode']) => {
    e.stopPropagation()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // no pointer capture (some test environments): dragging still follows the canvas events
    }
    const p = units(e)
    drag.current = { k, mode, startX: p.x, startY: p.y, start: layout }
    setActive(k)
  }
  const onMove = (e: PointerEvent<SVGElement>) => {
    const d = drag.current
    if (!d) return
    const p = units(e)
    const dx = p.x - d.startX
    const dy = p.y - d.startY
    const s = d.start.squares[d.k]
    if (!s) return
    setLayout(
      d.mode === 'move'
        ? moveSquare(d.start, d.k, dx, dy)
        : resizeTopLeft(d.start, d.k, s.size + Math.max(dx, dy)),
    )
  }
  const endDrag = () => {
    drag.current = null
  }

  const onKey = (e: KeyboardEvent, k: number) => {
    const s = layout.squares[k]
    if (!s) return
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-MOVE_STEP, 0],
      ArrowRight: [MOVE_STEP, 0],
      ArrowUp: [0, -MOVE_STEP],
      ArrowDown: [0, MOVE_STEP],
    }
    const move = moves[e.key]
    if (move) setLayout(moveSquare(layout, k, move[0], move[1]))
    else if (e.key === '+' || e.key === '=') setLayout(resizeSquare(layout, k, s.size + SIZE_STEP))
    else if (e.key === '-') setLayout(resizeSquare(layout, k, s.size - SIZE_STEP))
    else if (e.key === 'PageUp') front(k)
    else if (e.key === 'PageDown') back(k)
    else return
    e.preventDefault()
  }
  // Moving a square in the stack moves the selection with it.
  const front = (k: number) => {
    setLayout(bringToFront(layout, k))
    setActive(layout.squares.length - 1)
  }
  const back = (k: number) => {
    setLayout(sendToBack(layout, k))
    setActive(0)
  }

  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-[13px]/[1.45] opacity-80">{t('color.library.composition.intro')}</p>
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        role="group"
        aria-label={t('color.library.composition.figure', { name })}
        className="block w-full touch-none overflow-hidden rounded-lg border border-line select-none"
        onPointerMove={onMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerDown={() => setActive(null)}
      >
        <rect x="0" y="0" width={W} height={H} fill={fill(layout.ground)} />
        {layout.squares.map((s, k) => {
          const size = Math.round(s.size * 100)
          const isActive = k === active
          return (
            <g
              key={s.color}
              role="button"
              tabIndex={0}
              aria-pressed={isActive}
              aria-label={t('color.library.composition.square', {
                n: s.color + 1,
                hex: colors[s.color],
                size,
              })}
              onPointerDown={(e) => startDrag(e, k, 'move')}
              onFocus={() => setActive(k)}
              onKeyDown={(e) => onKey(e, k)}
              className="cursor-grab outline-none active:cursor-grabbing"
            >
              <rect x={s.x * W} y={s.y * W} width={s.size * W} height={s.size * W} fill={fill(s.color)} />
              {isActive ? (
                <>
                  <rect
                    x={s.x * W}
                    y={s.y * W}
                    width={s.size * W}
                    height={s.size * W}
                    fill="none"
                    stroke={readableInk(shown(hexToRgb01(colors[s.color] ?? '#808080')))}
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                  <rect
                    aria-hidden="true"
                    x={(s.x + s.size) * W - 9}
                    y={(s.y + s.size) * W - 9}
                    width="14"
                    height="14"
                    rx="3"
                    className="cursor-nwse-resize fill-paper stroke-ink stroke-2"
                    onPointerDown={(e) => startDrag(e, k, 'resize')}
                  />
                </>
              ) : null}
            </g>
          )
        })}
      </svg>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div
          role="group"
          aria-label={t('color.library.composition.ground')}
          className="flex items-center gap-1.5"
        >
          <span className="text-[13px] font-semibold opacity-70">
            {t('color.library.composition.ground')}
          </span>
          {colors.map((hex, i) => (
            <button
              key={`${hex}-${i}`}
              type="button"
              aria-pressed={layout.ground === i}
              aria-label={t('color.library.composition.groundLabel', { n: i + 1, hex })}
              title={hex}
              onClick={() => {
                setLayout(setGround(layout, i))
                setActive(null)
              }}
              className="size-7 rounded-md border border-line aria-pressed:shadow-[0_0_0_2px_var(--color-paper-2),0_0_0_4px_var(--color-ink)]"
              style={{ background: fill(i) }}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setLayout(defaultComposition(colors.length, layout.ground))
            setActive(null)
          }}
          className={`${TOOL_BUTTON} ml-auto`}
        >
          {t('color.library.composition.reset')}
        </button>
      </div>

      {selected && active !== null ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-panel px-3 py-2">
          <span
            aria-hidden="true"
            className="size-5 flex-none rounded border border-line"
            style={{ background: fill(selected.color) }}
          />
          <label htmlFor={sizeId} className="text-[13px] font-semibold">
            {t('color.library.composition.size', { n: selected.color + 1 })}
          </label>
          <input
            id={sizeId}
            type="range"
            min={Math.round(MIN_SQUARE * 100)}
            max={Math.round(MAX_SQUARE * 100)}
            value={Math.round(selected.size * 100)}
            onChange={(e) => setLayout(resizeSquare(layout, active, Number(e.target.value) / 100))}
            className="min-w-24 flex-1 accent-ink"
          />
          <button type="button" onClick={() => front(active)} className={TOOL_BUTTON}>
            {t('color.library.composition.front')}
          </button>
          <button type="button" onClick={() => back(active)} className={TOOL_BUTTON}>
            {t('color.library.composition.back')}
          </button>
        </div>
      ) : (
        <Note>{t('color.library.composition.selectHint')}</Note>
      )}

      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-semibold opacity-70">{t('color.library.composition.shares')}</span>
        <div aria-hidden="true" className="flex h-3 overflow-hidden rounded-full border border-line">
          {shares.map((share, i) => (
            <span key={i} style={{ width: `${share * 100}%`, background: fill(i) }} />
          ))}
        </div>
        <ul className="flex flex-wrap gap-x-3 gap-y-1">
          {shares.map((share, i) => (
            <li key={i} className="flex items-center gap-1.5 text-xs tabular-nums">
              <span
                aria-hidden="true"
                className="size-3 rounded-sm border border-line"
                style={{ background: fill(i) }}
              />
              {t('color.library.composition.share', { n: i + 1, share: Math.round(share * 100) })}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Resizing from the bottom-right handle keeps the top-left corner in place. */
function resizeTopLeft(c: Composition, k: number, size: number): Composition {
  const s = c.squares[k]
  if (!s) return c
  const grown = resizeSquare(c, k, size)
  const next = grown.squares[k]
  if (!next) return c
  return moveSquare(grown, k, s.x - next.x, s.y - next.y)
}
