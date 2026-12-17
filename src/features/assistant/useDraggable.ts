import { useCallback, useEffect, useRef, useState } from 'react'
import type React from 'react'

/** Distance from the viewport's bottom-right corner, so it survives resizes. */
export type Offset = { right: number; bottom: number }

const MARGIN = 8
/** Pointer travel (px) before a press counts as a drag instead of a click. */
const DRAG_THRESHOLD = 5

function read(key: string, fallback: Offset): Offset {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    const v = JSON.parse(raw) as Partial<Offset>
    if (typeof v.right === 'number' && typeof v.bottom === 'number')
      return { right: v.right, bottom: v.bottom }
  } catch {
    // Corrupt or unavailable storage: use the default spot.
  }
  return fallback
}

/** Keeps the element fully inside the viewport. */
function clamp(o: Offset, el: HTMLElement | null, minBottom: number): Offset {
  if (!el) return o
  const { width, height } = el.getBoundingClientRect()
  const maxRight = Math.max(MARGIN, window.innerWidth - width - MARGIN)
  const maxBottom = Math.max(minBottom, window.innerHeight - height - MARGIN)
  return {
    right: Math.round(Math.min(Math.max(o.right, MARGIN), maxRight)),
    bottom: Math.round(Math.min(Math.max(o.bottom, minBottom), maxBottom)),
  }
}

/**
 * Lets the user drag a fixed-position element with a mouse, finger or pen.
 * The position is remembered per browser under `key`. Spread `handleProps`
 * on the grab area; call `wasDragged()` in its click handler to ignore the
 * click that ends a drag. `nudge` moves it from the keyboard.
 *
 * `minBottom` keeps it clear of fixed UI at the bottom (the mobile tab bar).
 * Only call this on the client (the app shell mounts after auth).
 */
export function useDraggable<T extends HTMLElement>(
  key: string,
  fallback: Offset,
  { minBottom = MARGIN, enabled = true } = {},
) {
  const ref = useRef<T>(null)
  const [offset, setOffset] = useState<Offset>(() => read(key, fallback))
  const [dragging, setDragging] = useState(false)
  const start = useRef<{ x: number; y: number; o: Offset; moved: boolean }>(
    null,
  )
  const dragged = useRef(false)

  // Re-fit after mount (stored spot from a bigger window) and on resize.
  useEffect(() => {
    if (!enabled) return
    const fit = () => setOffset((o) => clamp(o, ref.current, minBottom))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [enabled, minBottom])

  const save = useCallback(
    (o: Offset) => {
      try {
        window.localStorage.setItem(key, JSON.stringify(o))
      } catch {
        // Not persisted; it still moves for this visit.
      }
    },
    [key],
  )

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (!enabled || e.button !== 0) return
    // Let buttons inside a drag handle (e.g. a header) work normally.
    // (The handle itself may be a button, like the launcher.)
    const control = (e.target as HTMLElement).closest('button, a, input')
    if (control && control !== e.currentTarget) return
    start.current = { x: e.clientX, y: e.clientY, o: offset, moved: false }
    dragged.current = false
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const s = start.current
    if (!s) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (!s.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    if (!s.moved) {
      s.moved = true
      setDragging(true)
    }
    e.preventDefault()
    setOffset(
      clamp(
        { right: s.o.right - dx, bottom: s.o.bottom - dy },
        ref.current,
        minBottom,
      ),
    )
  }

  const end = (e: React.PointerEvent<HTMLElement>) => {
    const s = start.current
    if (!s) return
    start.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId)
    if (!s.moved) return
    dragged.current = true
    setDragging(false)
    setOffset((o) => {
      save(o)
      return o
    })
  }

  const nudge = (dx: number, dy: number) =>
    setOffset((o) => {
      const next = clamp(
        { right: o.right - dx, bottom: o.bottom - dy },
        ref.current,
        minBottom,
      )
      save(next)
      return next
    })

  return {
    ref,
    dragging,
    style: enabled
      ? ({ right: offset.right, bottom: offset.bottom } as const)
      : undefined,
    handleProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: end,
      onPointerCancel: end,
    },
    /** True once, right after a drag ends; use it to swallow that click. */
    wasDragged: () => {
      const d = dragged.current
      dragged.current = false
      return d
    },
    nudge,
  }
}
