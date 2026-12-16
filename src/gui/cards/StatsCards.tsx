import { For, Show, type JSX } from "solid-js"
import type { Context } from "@opencode/plugin/gui"
import { formatPercent, formatTokens, formatUSD } from "../../core/format"
import type { SessionStats } from "../../core/stats"
import { Bar } from "../charts/Bar"
import { TOKEN_COLORS } from "../charts/palette"
import { Card, Tile, TileGrid } from "./Card"

// The bar shows the prompt side only. Whether `output` already includes `reasoning` is not documented, so stacking
// them could count reasoning twice; both stay as tiles.
const KINDS = ["input", "cacheRead", "cacheWrite"] as const

/** Token totals of the session by kind, as a composition bar and tiles, and the cache hit ratio. */
export function TokenStatsCard(props: { readonly ctx: Context; readonly stats: SessionStats }): JSX.Element {
  const t = (key: string) => props.ctx.t(key)
  const items = () =>
    KINDS.map((kind) => ({
      color: TOKEN_COLORS[kind],
      tokens: props.stats.tokens[kind],
      title: `${t(`tokens.${kind}`)}: ${formatTokens(props.stats.tokens[kind])}`,
    })).filter((item) => item.tokens > 0)
  const sum = () => items().reduce((total, item) => total + item.tokens, 0)
  return (
    <Card title={t("card.tokens")}>
      <Show when={sum() > 0}>
        <Bar items={items()} limit={sum()} />
        <div style={{ display: "flex", "flex-wrap": "wrap", gap: "4px 10px", "font-size": "11px", opacity: 0.8 }}>
          <For each={KINDS.filter((kind) => props.stats.tokens[kind] > 0)}>
            {(kind) => (
              <span style={{ display: "inline-flex", "align-items": "center", gap: "4px" }}>
                <span style={{ width: "8px", height: "8px", "border-radius": "2px", background: TOKEN_COLORS[kind] }} />
                {t(`tokens.${kind}`)}
              </span>
            )}
          </For>
        </div>
      </Show>
      <TileGrid>
        <Tile label={t("tokens.input")} value={formatTokens(props.stats.tokens.input)} />
        <Tile label={t("tokens.output")} value={formatTokens(props.stats.tokens.output)} />
        <Tile label={t("tokens.reasoning")} value={formatTokens(props.stats.tokens.reasoning)} />
        <Tile label={t("tokens.cacheRead")} value={formatTokens(props.stats.tokens.cacheRead)} />
        <Tile label={t("tokens.cacheWrite")} value={formatTokens(props.stats.tokens.cacheWrite)} />
        <Tile
          label={t("tokens.hitRatio")}
          value={props.stats.cacheHitRatio === undefined ? "–" : formatPercent(props.stats.cacheHitRatio)}
          hint={t("tokens.hitRatioHint")}
        />
      </TileGrid>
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
      <TileGrid>
        <Tile label={t("stats.steps")} value={String(props.stats.steps)} />
        <Tile label={t("stats.turns")} value={String(props.stats.turns)} />
        <Tile label={t("stats.compactions")} value={String(props.stats.compactions)} />
        <Tile label={t("stats.modelChanges")} value={String(props.stats.modelChanges)} />
        <Tile label={t("stats.cost")} value={formatUSD(props.stats.cost)} />
        <Show when={differs()}>
          <Tile label={t("stats.costWithSubAgents")} value={formatUSD(props.withSubAgents)} />
        </Show>
      </TileGrid>
    </Card>
  )
}
