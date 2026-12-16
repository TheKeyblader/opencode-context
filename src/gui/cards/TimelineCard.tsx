import { createMemo, createSignal, For, Show, type JSX } from "solid-js"
import type { SessionMessageInfo } from "@opencode/client"
import type { Context } from "@opencode/plugin/gui"
import { formatTokens } from "../../core/format"
import { byTurn, timeline, type TimelinePoint } from "../../core/timeline"
import { SUBTLE, TIMELINE_COLORS } from "../charts/palette"
import { Card } from "./Card"

type Mode = "total" | "delta"
type Unit = "step" | "turn"

/** Chart height in viewBox units; the SVG is stretched to the card width, so only lines need `non-scaling-stroke`. */
const H = 100
/** Fewest bar slots of the viewBox, so a short session does not get a few huge bars. */
const MIN_SLOTS = 24

function Segmented<T extends string>(props: {
  readonly value: T
  readonly options: ReadonlyArray<{ readonly value: T; readonly label: string }>
  readonly onChange: (value: T) => void
}): JSX.Element {
  return (
    <span style={{ display: "inline-flex", gap: "2px" }}>
      <For each={props.options}>
        {(option) => (
          <button
            type="button"
            aria-pressed={props.value === option.value}
            onClick={() => props.onChange(option.value)}
            style={{
              border: "none",
              "border-radius": "5px",
              padding: "1px 6px",
              font: "inherit",
              "font-size": "11px",
              color: "inherit",
              cursor: "pointer",
              background: props.value === option.value ? SUBTLE : "transparent",
              opacity: props.value === option.value ? 1 : 0.6,
            }}
          >
            {option.label}
          </button>
        )}
      </For>
    </span>
  )
}

const clock = (time: number) => {
  const date = new Date(time)
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}

/**
 * How the context grew: one bar per step (or per turn) of the session, from its stored messages, across compactions.
 * Total mode shows the prompt size against the window limit, Delta mode the change from the previous bar. Markers
 * show compactions and model switches before the bar they precede. No message text is rendered.
 */
export function TimelineCard(props: {
  readonly ctx: Context
  readonly messages: ReadonlyArray<SessionMessageInfo>
  readonly limit: number | undefined
  readonly trigger: number | undefined
}): JSX.Element {
  const t = (key: string) => props.ctx.t(key)
  const [mode, setMode] = createSignal<Mode>("total")
  const [unit, setUnit] = createSignal<Unit>("step")

  const data = createMemo(() => timeline(props.messages))
  const points = createMemo(() => (unit() === "turn" ? byTurn(data().points) : data().points))
  const slots = createMemo(() => Math.max(MIN_SLOTS, points().length))
  // Total: the window limit when known, else the largest prompt. Delta: the largest change either way.
  const scale = createMemo(() => {
    if (mode() === "delta") return points().reduce((max, p) => Math.max(max, Math.abs(p.delta)), 1)
    return props.limit ?? points().reduce((max, p) => Math.max(max, p.prompt), 1)
  })
  const bars = createMemo(() =>
    points().map((p) => {
      let geometry: { y: number; h: number; color: string }
      if (mode() === "total") {
        const h = Math.min(H, (p.prompt / scale()) * H)
        geometry = { y: H - h, h, color: TIMELINE_COLORS.bar }
      } else {
        const h = (Math.abs(p.delta) / scale()) * (H / 2)
        geometry =
          p.delta >= 0 ? { y: H / 2 - h, h, color: TIMELINE_COLORS.up } : { y: H / 2, h, color: TIMELINE_COLORS.down }
      }
      const label = unit() === "turn" ? `${t("timeline.turn")} ${p.turn}` : `${t("timeline.step")} ${p.step}`
      const delta = `${p.delta > 0 ? "+" : ""}${formatTokens(p.delta)}`
      return { ...geometry, hint: `${label} · ${formatTokens(p.prompt)} · ${delta} · ${clock(p.time)}` }
    }),
  )
  // A marker sits before the first drawn bar at or after its step; past the last bar when no step follows.
  const markers = createMemo(() =>
    data().markers.map((marker) => {
      const index = marker.beforeStep === undefined ? -1 : points().findIndex((p) => p.step >= marker.beforeStep!)
      return {
        x: index < 0 ? points().length : index,
        color: TIMELINE_COLORS[marker.kind],
        hint: `${t(`timeline.marker.${marker.kind}`)} · ${clock(marker.time)}`,
      }
    }),
  )
  const summary = () => {
    const last = points()[points().length - 1]
    const key = unit() === "turn" ? "timeline.summary.turns" : "timeline.summary.steps"
    return props.ctx.plural(key, points().length, { last: formatTokens(last?.prompt ?? 0) })
  }
  const line = (y: number): JSX.Element => (
    <line
      x1={0}
      x2={slots()}
      y1={y}
      y2={y}
      stroke="currentColor"
      stroke-width="1"
      stroke-dasharray="3 3"
      opacity="0.4"
      vector-effect="non-scaling-stroke"
    />
  )

  return (
    <Card
      title={t("card.timeline")}
      actions={
        <span style={{ display: "inline-flex", gap: "6px" }}>
          <Segmented
            value={mode()}
            onChange={setMode}
            options={[
              { value: "total", label: t("timeline.total") },
              { value: "delta", label: t("timeline.delta") },
            ]}
          />
          <Segmented
            value={unit()}
            onChange={setUnit}
            options={[
              { value: "step", label: t("timeline.step") },
              { value: "turn", label: t("timeline.turn") },
            ]}
          />
        </span>
      }
    >
      <Show
        when={points().length > 0}
        fallback={<div style={{ "font-size": "12px", opacity: 0.7 }}>{t("timeline.empty")}</div>}
      >
        <div style={{ "font-size": "11px", opacity: 0.7, "font-variant-numeric": "tabular-nums" }}>
          {mode() === "delta" ? "±" : ""}
          {formatTokens(scale())}
        </div>
        <svg
          viewBox={`0 0 ${slots()} ${H}`}
          preserveAspectRatio="none"
          width="100%"
          height="120"
          role="img"
          aria-label={summary()}
          style={{ display: "block", overflow: "visible" }}
        >
          <Show when={mode() === "delta"} fallback={line(H)}>
            {line(H / 2)}
          </Show>
          <Show when={mode() === "total" && props.limit !== undefined}>{line(0)}</Show>
          <Show when={mode() === "total" && props.trigger !== undefined && props.trigger <= scale()}>
            {line(H - (props.trigger! / scale()) * H)}
          </Show>
          <For each={bars()}>
            {(bar, i) => (
              <g>
                <title>{bar.hint}</title>
                <rect x={i()} y={0} width={1} height={H} fill="transparent" />
                <rect x={i() + 0.1} width={0.8} y={bar.y} height={bar.h} fill={bar.color} />
              </g>
            )}
          </For>
          <For each={markers()}>
            {(marker) => (
              <line
                x1={marker.x}
                x2={marker.x}
                y1={0}
                y2={H}
                stroke={marker.color}
                stroke-width="2"
                vector-effect="non-scaling-stroke"
              >
                <title>{marker.hint}</title>
              </line>
            )}
          </For>
        </svg>
      </Show>
    </Card>
  )
}
