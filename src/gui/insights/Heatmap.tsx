import { createEffect, createMemo, For, type JSX } from "solid-js"
import type { Context } from "@opencode/plugin/gui"
import { formatCount } from "../../core/format"
import { heatmapWeeks } from "../../core/insights"
import { TIMELINE_COLORS } from "../charts/palette"

const CELL = 11
const STEP = CELL + 2
/** Opacity of the accent colour by level; level 0 is the faint text colour. */
const OPACITY = [0.1, 0.3, 0.5, 0.75, 1] as const

/** Daily steps as squares, one column per week (Monday on top), scrolling sideways when the range is long. */
export function Heatmap(props: {
  readonly ctx: Context
  readonly activity: ReadonlyArray<{ date: string; steps: number }>
  readonly from: number
  readonly to: number
}): JSX.Element {
  const weeks = createMemo(() => heatmapWeeks(props.activity, props.from, props.to))
  const tooltip = (date: string, steps: number) =>
    `${date} · ${props.ctx.plural("insights.steps", steps, { formatted: formatCount(steps) })}`
  let box: HTMLDivElement | undefined
  // The latest week is the one that matters: keep the right end in view whenever the grid is drawn again.
  createEffect(() => {
    weeks()
    if (box) box.scrollLeft = box.scrollWidth
  })
  return (
    <div ref={box} style={{ "overflow-x": "auto", "padding-bottom": "4px" }}>
      <svg width={weeks().length * STEP} height={7 * STEP} role="img" aria-label={props.ctx.t("card.heatmap")}>
        <For each={weeks()}>
          {(week, w) => (
            <For each={week.filter((cell) => !cell.outside)}>
              {(cell) => (
                <rect
                  x={w() * STEP}
                  y={week.indexOf(cell) * STEP}
                  width={CELL}
                  height={CELL}
                  rx="2"
                  fill={cell.level === 0 ? "currentColor" : TIMELINE_COLORS.bar}
                  opacity={OPACITY[cell.level]}
                >
                  <title>{tooltip(cell.date, cell.steps)}</title>
                </rect>
              )}
            </For>
          )}
        </For>
      </svg>
    </div>
  )
}
