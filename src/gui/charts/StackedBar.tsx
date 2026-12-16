import { For, Show, type JSX } from "solid-js"
import { barLayout } from "../../core/bar"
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
  const layout = () =>
    barLayout(
      props.segments.map((segment) => segment.tokens),
      props.limit,
      props.marker,
      width,
    )
  const rects = () => layout().rects.map((rect, i) => ({ ...rect, segment: props.segments[i]! }))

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
      <Show when={layout().marker}>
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
