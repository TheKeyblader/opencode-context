import { Show, type JSX } from "solid-js"
import type { Context } from "@opencode/plugin/gui"
import { formatPercent, formatTokens, formatUSD } from "../../core/format"
import type { SessionStats } from "../../core/stats"
import { Card, Row } from "./Card"

/** Token totals of the session by kind, and the cache hit ratio. */
export function TokenStatsCard(props: { readonly ctx: Context; readonly stats: SessionStats }): JSX.Element {
  const t = (key: string) => props.ctx.t(key)
  return (
    <Card title={t("card.tokens")}>
      <Row label={t("tokens.input")} value={formatTokens(props.stats.tokens.input)} />
      <Row label={t("tokens.output")} value={formatTokens(props.stats.tokens.output)} />
      <Row label={t("tokens.reasoning")} value={formatTokens(props.stats.tokens.reasoning)} />
      <Row label={t("tokens.cacheRead")} value={formatTokens(props.stats.tokens.cacheRead)} />
      <Row label={t("tokens.cacheWrite")} value={formatTokens(props.stats.tokens.cacheWrite)} />
      <Row
        label={t("tokens.hitRatio")}
        value={props.stats.cacheHitRatio === undefined ? "–" : formatPercent(props.stats.cacheHitRatio)}
        hint={t("tokens.hitRatioHint")}
      />
    </Card>
  )
}

/**
 * Counts and cost. `withSubAgents` is the cost including sub-agent sessions (`data.session.cost`); it is shown only
 * when it differs from the session's own cost.
 */
export function ContextStatsCard(props: {
  readonly ctx: Context
  readonly stats: SessionStats
  readonly withSubAgents: number
}): JSX.Element {
  const t = (key: string) => props.ctx.t(key)
  // Costs are sums of floats; compare at the tenth of a cent, below what is displayed.
  const differs = () => Math.abs(props.withSubAgents - props.stats.cost) >= 0.001
  return (
    <Card title={t("card.stats")}>
      <Row label={t("stats.steps")} value={String(props.stats.steps)} />
      <Row label={t("stats.turns")} value={String(props.stats.turns)} />
      <Row label={t("stats.compactions")} value={String(props.stats.compactions)} />
      <Row label={t("stats.modelChanges")} value={String(props.stats.modelChanges)} />
      <Row label={t("stats.cost")} value={formatUSD(props.stats.cost)} />
      <Show when={differs()}>
        <Row label={t("stats.costWithSubAgents")} value={formatUSD(props.withSubAgents)} />
      </Show>
    </Card>
  )
}
