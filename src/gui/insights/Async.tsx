import { Show, type JSX } from "solid-js"
import type { Context } from "@opencode/plugin/gui"
import { ERROR_COLOR } from "../charts/palette"

/** Styles shared by the Insights rows. */
export const muted: JSX.CSSProperties = { "font-size": "11px", opacity: 0.6, "font-variant-numeric": "tabular-nums" }
export const row: JSX.CSSProperties = { display: "flex", "align-items": "center", gap: "8px", "font-size": "12px" }

/**
 * Shows what an async fetch gives: the loader before the first result, an error line when it failed, else the value.
 * `value` is undefined until a result for the current request exists (a stale one must be passed as undefined).
 */
export function Async<T>(props: {
  readonly ctx: Context
  readonly value: T | undefined
  readonly loading: boolean
  readonly error: unknown
  readonly children: (value: T) => JSX.Element
}): JSX.Element {
  return (
    <Show
      when={props.error === undefined}
      fallback={<div style={{ "font-size": "12px", color: ERROR_COLOR }}>{props.ctx.t("insights.error")}</div>}
    >
      <Show
        when={props.value}
        fallback={
          <Show when={props.loading}>
            <props.ctx.ui.Loader size="large" />
          </Show>
        }
      >
        {(value) => props.children(value())}
      </Show>
    </Show>
  )
}
