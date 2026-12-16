import { For, Show, type JSX } from "solid-js"
import type { Segment } from "../../core/categories"
import { formatTokens } from "../../core/format"
import { segmentColor } from "./palette"

/**
 * Horizontal stacked bar: one rectangle per segment, scaled to `limit`, with an optional tick at `marker`.
 * Hand-written SVG; hover text comes from `<title>` elements. `title` translates a segment label key.
 */
export function StackedBar(props: {
  readonly segments: ReadonlyArray<Segment>
  readonly limit: number
  readonly marker?: number
  readonly markerLabel: string
  readonly title: (key: string) => string
}): JSX.Element {
  const width = 1000
  const height = 16
  const scale = (tokens: number) => (props.limit > 0 ? Math.min(width, (tokens / props.limit) * width) : 0)
  const rects = () => {
    let x = 0
    return props.segments.map((segment) => {
      const w = Math.max(0, Math.min(scale(segment.tokens), width - x))
      const rect = { segment, x, w }
      x += w
      return rect
    })
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      width="100%"
      height={height}
      role="img"
      style={{ display: "block", overflow: "visible" }}
    >
      <rect width={width} height={height} rx="3" fill="currentColor" opacity="0.12" />
      <For each={rects()}>
        {(rect) => (
          <rect x={rect.x} width={rect.w} height={height} fill={segmentColor(rect.segment.id)}>
            <title>{`${props.title(rect.segment.label)}: ${formatTokens(rect.segment.tokens)}`}</title>
          </rect>
        )}
      </For>
      <Show when={props.marker !== undefined && props.marker > 0 ? scale(props.marker) : undefined}>
        {(x) => (
          <line
            x1={x()}
            x2={x()}
            y1={-3}
            y2={height + 3}
            stroke="currentColor"
            stroke-width="3"
            vector-effect="non-scaling-stroke"
          >
            <title>{`${props.markerLabel}: ${formatTokens(props.marker ?? 0)}`}</title>
          </line>
        )}
      </Show>
    </svg>
  )
}
