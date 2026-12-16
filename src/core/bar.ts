/** A rectangle of the stacked bar, in bar units (`0` to the bar width). */
export interface BarRect {
  x: number
  w: number
}

/** Geometry of a stacked bar. */
export interface BarLayout {
  /** One rectangle per input value, in order, laid end to end. */
  rects: BarRect[]
  /** Position of the marker, or `undefined` when it is not drawn. */
  marker: number | undefined
}

/**
 * Lays out a stacked bar of `tokens` against `limit`, on a bar `width` units wide.
 *
 * Each value is scaled to the limit and clamped so the stack never leaves `[0, width]`: values beyond the limit are
 * cut, later ones get zero width. A non-positive or non-finite limit gives zero widths and no marker. The marker is
 * hidden when it is not in `(0, limit]`: a trigger beyond the window has no place on the bar, and clamping it would
 * show a position that is wrong.
 */
export function barLayout(
  tokens: ReadonlyArray<number>,
  limit: number,
  marker: number | undefined,
  width = 1000,
): BarLayout {
  const valid = Number.isFinite(limit) && limit > 0
  let x = 0
  const rects = tokens.map((value) => {
    const w = valid && value > 0 ? Math.min((value / limit) * width, width - x) : 0
    const rect = { x, w }
    x += w
    return rect
  })
  const shown = valid && marker !== undefined && marker > 0 && marker <= limit
  return { rects, marker: shown ? (marker / limit) * width : undefined }
}
