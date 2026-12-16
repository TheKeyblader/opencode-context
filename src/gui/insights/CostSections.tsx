import { For, Show, type JSX } from "solid-js"
import type { Context } from "@opencode/plugin/gui"
import { formatCount, formatUSD } from "../../core/format"
import { localDate, type TopSession } from "../../core/insights"
import { TIMELINE_COLORS } from "../charts/palette"
import { muted, row } from "./Async"

/** One day of the cost chart. */
export interface DayCost {
  /** Local midnight of the day. */
  from: number
  cost: number
}

/** Cost of each of the last days as bars; the tallest day fills the height. */
export function DailyCost(props: { readonly days: ReadonlyArray<DayCost> }): JSX.Element {
  const max = () => Math.max(0.000001, ...props.days.map((day) => day.cost))
  return (
    <div style={{ display: "flex", gap: "6px", "align-items": "flex-end", height: "96px" }}>
      <For each={props.days}>
        {(day) => (
          <div
            title={`${localDate(day.from)} · ${formatUSD(day.cost)}`}
            style={{
              flex: 1,
              display: "flex",
              "flex-direction": "column",
              "justify-content": "flex-end",
              height: "100%",
            }}
          >
            <div
              style={{
                height: `${(day.cost / max()) * 100}%`,
                "min-height": day.cost > 0 ? "2px" : 0,
                background: TIMELINE_COLORS.bar,
                "border-radius": "3px 3px 0 0",
              }}
            />
            <div style={{ ...muted, "text-align": "center", "margin-top": "2px" }}>{localDate(day.from).slice(8)}</div>
          </div>
        )}
      </For>
    </div>
  )
}

/** The most expensive sessions, each with the cost of its sub-agents; a click opens the session. */
export function TopSessions(props: {
  readonly ctx: Context
  readonly sessions: ReadonlyArray<TopSession>
  /** The number of sessions read when the cap stopped the search; undefined when every session in range was read. */
  readonly cap: number | undefined
  readonly open: (id: string) => void
}): JSX.Element {
  return (
    <>
      <For each={props.sessions} fallback={<div style={muted}>{props.ctx.t("insights.none")}</div>}>
        {(session) => (
          <button
            type="button"
            title={`${session.title}\n${session.id}`}
            onClick={() => props.open(session.id)}
            style={{
              ...row,
              border: "none",
              background: "transparent",
              color: "inherit",
              font: "inherit",
              "font-size": "12px",
              cursor: "pointer",
              "text-align": "left",
              padding: "2px 0",
            }}
          >
            <span
              style={{
                flex: 1,
                "min-width": 0,
                overflow: "hidden",
                "text-overflow": "ellipsis",
                "white-space": "nowrap",
              }}
            >
              {session.title || props.ctx.t("insights.untitled")}
            </span>
            <Show when={session.sessions > 1}>
              <span style={muted}>+{session.sessions - 1}</span>
            </Show>
            <span style={{ ...muted, opacity: 0.9 }}>{formatUSD(session.cost)}</span>
            <span style={muted}>{localDate(session.updated)}</span>
          </button>
        )}
      </For>
      <Show when={props.cap}>
        {(cap) => <div style={muted}>{props.ctx.t("insights.capped", { count: formatCount(cap()) })}</div>}
      </Show>
    </>
  )
}
