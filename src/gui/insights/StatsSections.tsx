import { For, Show, type JSX } from "solid-js"
import type { SessionStatsInfo } from "@opencode/client"
import type { Context } from "@opencode/plugin/gui"
import { formatCount, formatDuration, formatTokens, formatUSD } from "../../core/format"
import { ERROR_COLOR, SUBTLE, TIMELINE_COLORS } from "../charts/palette"
import { Tile, TileGrid } from "../cards/Card"
import { muted, row } from "./Async"

/** Totals of the range as metric tiles. */
export function Kpis(props: { readonly ctx: Context; readonly stats: SessionStatsInfo }): JSX.Element {
  const t = (key: string) => props.ctx.t(key)
  const tokens = () => {
    const usage = props.stats.tokens
    return usage.input + usage.output + usage.reasoning + usage.cache.read + usage.cache.write
  }
  return (
    <TileGrid>
      <Tile label={t("insights.sessions")} value={formatCount(props.stats.sessions)} />
      <Tile label={t("insights.subagents")} value={formatCount(props.stats.subagents)} />
      <Tile label={t("insights.prompts")} value={formatCount(props.stats.prompts)} />
      <Tile label={t("insights.stepsLabel")} value={formatCount(props.stats.steps)} />
      <Tile label={t("insights.tokens")} value={formatTokens(tokens())} />
      <Tile label={t("insights.cost")} value={formatUSD(props.stats.cost)} />
      <Tile label={t("insights.activeDays")} value={String(props.stats.activeDays)} />
      <Tile label={t("insights.streak")} value={String(props.stats.streak)} />
    </TileGrid>
  )
}

/** Steps, tokens and cost per model, with a bar for each model's share of the cost (of the steps when free). */
export function Models(props: { readonly ctx: Context; readonly stats: SessionStatsInfo }): JSX.Element {
  const models = () => [...props.stats.models].sort((a, b) => b.cost - a.cost || b.steps - a.steps)
  const share = (model: SessionStatsInfo["models"][number]) => {
    const byCost = props.stats.models.reduce((sum, m) => sum + m.cost, 0)
    const total = byCost > 0 ? byCost : props.stats.models.reduce((sum, m) => sum + m.steps, 0)
    return total > 0 ? (byCost > 0 ? model.cost : model.steps) / total : 0
  }
  return (
    <For each={models()} fallback={<div style={muted}>{props.ctx.t("insights.none")}</div>}>
      {(model) => {
        const name = `${model.model.providerID}/${model.model.id}`
        const tokens = model.tokens
        return (
          <div style={{ display: "flex", "flex-direction": "column", gap: "3px" }}>
            <div style={row}>
              <span title={name} style={{ flex: 1, "min-width": 0, overflow: "hidden", "text-overflow": "ellipsis" }}>
                {model.model.id}
              </span>
              <span style={muted}>
                {props.ctx.plural("insights.steps", model.steps, { formatted: formatCount(model.steps) })}
              </span>
              <span style={muted}>
                {formatTokens(tokens.input + tokens.output + tokens.reasoning + tokens.cache.read + tokens.cache.write)}
              </span>
              <span style={{ ...muted, opacity: 0.9 }}>{formatUSD(model.cost)}</span>
            </div>
            <div style={{ height: "3px", "border-radius": "2px", background: SUBTLE }}>
              <div
                style={{
                  height: "100%",
                  width: `${share(model) * 100}%`,
                  "border-radius": "2px",
                  background: TIMELINE_COLORS.bar,
                }}
              />
            </div>
          </div>
        )
      }}
    </For>
  )
}

/** The ten most called tools: calls, failures in red, and the median duration. */
export function Tools(props: { readonly ctx: Context; readonly stats: SessionStatsInfo }): JSX.Element {
  const usage = () => {
    const tools = props.stats.tools
    return tools.mode === "detail" ? [...tools.usage].sort((a, b) => b.calls - a.calls).slice(0, 10) : []
  }
  return (
    <For each={usage()} fallback={<div style={muted}>{props.ctx.t("insights.none")}</div>}>
      {(tool) => (
        <div style={row}>
          <span style={{ flex: 1, "min-width": 0, overflow: "hidden", "text-overflow": "ellipsis" }}>{tool.name}</span>
          <Show when={tool.failed > 0}>
            <span style={{ ...muted, opacity: 1, color: ERROR_COLOR }}>
              {props.ctx.plural("insights.failed", tool.failed)}
            </span>
          </Show>
          <span style={muted}>
            {props.ctx.plural("insights.calls", tool.calls, { formatted: formatCount(tool.calls) })}
          </span>
          <Show when={tool.durationP50}>
            {(median) => (
              <span style={muted} title={props.ctx.t("insights.median")}>
                {formatDuration(median())}
              </span>
            )}
          </Show>
        </div>
      )}
    </For>
  )
}
