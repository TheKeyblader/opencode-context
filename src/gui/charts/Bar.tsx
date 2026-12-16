import { Index, Show, type JSX } from "solid-js"
import { barLayout } from "../../core/bar"
import { SUBTLE } from "./palette"

/** One part of a {@link Bar}. `title` is the hover text. */
export interface BarItem {
  readonly color: string
  readonly tokens: number
  readonly title: string
}

/**
 * Horizontal stacked bar made of flex children, so the rounded ends keep their shape at any width. Parts are scaled to
 * `limit`; the optional marker is a tick slightly taller than the bar.
 */
export function Bar(props: {
  readonly items: ReadonlyArray<BarItem>
  readonly limit: number
  readonly marker?: number
  readonly markerTitle?: string
  /** Height of the track in px. Defaults to 10; the box around it is 6px taller so a marker can overshoot. */
  readonly size?: number
}): JSX.Element {
  const size = () => props.size ?? 10
  const layout = () =>
    barLayout(
      props.items.map((item) => item.tokens),
      props.limit,
      props.marker,
      100,
    )
  return (
    <div style={{ position: "relative", height: `${size() + 6}px` }}>
      <div
        style={{
          position: "absolute",
          inset: "3px 0",
          display: "flex",
          overflow: "hidden",
          "border-radius": `${size() / 2}px`,
          background: SUBTLE,
        }}
      >
        {/* Index keeps one element per position: layout() rebuilds its array on every update. */}
        <Index each={layout().rects}>
          {(rect, i) => (
            <Show when={rect().w > 0}>
              <div
                title={props.items[i]?.title}
                style={{
                  width: `${rect().w}%`,
                  background: props.items[i]?.color,
                  // A mid-grey inset line separates neighbours on light and dark themes alike.
                  "box-shadow": "inset -1px 0 0 rgba(128, 128, 128, 0.5)",
                  "flex-shrink": 0,
                }}
              />
            </Show>
          )}
        </Index>
      </div>
      <Show when={layout().marker}>
        {(position) => (
          <div
            title={props.markerTitle}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: `${position()}%`,
              width: "2px",
              "margin-left": "-1px",
              background: "currentColor",
            }}
          />
        )}
      </Show>
    </div>
  )
}
