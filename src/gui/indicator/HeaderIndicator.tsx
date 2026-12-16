import { createSignal, Show, type JSX } from "solid-js"
import type { Context, Persisted, SlotMap } from "@opencode/plugin/gui"
import { groupTotals, segments } from "../../core/categories"
import { formatPercent, formatPercentShort, formatTokens } from "../../core/format"
import { resolveSettings } from "../../core/settings"
import { Bar } from "../charts/Bar"
import { groupColor, SUBTLE } from "../charts/palette"
import type { StoredSettings } from "../settings"
import { createSessionUsage } from "../usage"

/**
 * Session header button: a mini bar of the three group totals against the window, the window percentage, and a click
 * that toggles the Context panel. It fetches only while its timeline is the one on screen, and renders nothing before
 * the first result or when the request fails (the panel shows errors).
 */
export function HeaderIndicator(props: {
  readonly ctx: Context
  readonly input: SlotMap["session.header"]
  readonly prefs: Persisted<StoredSettings, StoredSettings>
}): JSX.Element {
  const t = (key: string) => props.ctx.t(key)
  const on = () => resolveSettings(props.prefs.value).indicator
  // Off means no fetch either: the usage hook stays idle while it is disabled.
  const state = createSessionUsage(
    props.ctx,
    () => props.input.session,
    () => props.input.active && on(),
  )
  const [hover, setHover] = createSignal(false)
  const value = () => (on() && state.error() === undefined ? state.usage() : undefined)

  return (
    <Show when={value()}>
      {(usage) => {
        const totals = () => groupTotals(segments(usage().buckets))
        const ratio = () => (usage().window.limit > 0 ? usage().window.measured / usage().window.limit : 0)
        const hint = () => {
          const trigger = usage().window.compactionTrigger
          return [
            ...totals().map(
              (entry) => `${t(`group.${entry.group}`)} ${formatTokens(entry.tokens)} · ${formatPercent(entry.share)}`,
            ),
            ...(trigger === undefined ? [] : [`${t("current.trigger")}: ${formatTokens(trigger)}`]),
          ].join("\n")
        }
        return (
          <button
            type="button"
            aria-label={t("indicator.label")}
            title={hint()}
            onClick={() => props.ctx.layout.toggle(`${props.ctx.id}:context`, props.input.session)}
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            style={{
              display: "inline-flex",
              "align-items": "center",
              gap: "6px",
              padding: "2px 6px",
              border: "none",
              "border-radius": "6px",
              background: hover() ? SUBTLE : "transparent",
              color: "inherit",
              cursor: "pointer",
              font: "inherit",
              "font-size": "11px",
              "font-variant-numeric": "tabular-nums",
            }}
          >
            <span style={{ width: "64px" }}>
              <Bar
                size={6}
                limit={usage().window.limit}
                items={totals().map((entry) => ({
                  color: groupColor(entry.group),
                  tokens: entry.tokens,
                  title: "",
                }))}
              />
            </span>
            <Show when={!props.input.compact}>
              <span>{formatPercentShort(ratio())}</span>
            </Show>
          </button>
        )
      }}
    </Show>
  )
}
