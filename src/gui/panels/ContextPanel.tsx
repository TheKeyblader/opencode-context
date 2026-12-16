import { createMemo, createSignal, Show, type JSX } from "solid-js"
import type { Context, PanelProps } from "@opencode/plugin/gui"
import { createLatest } from "@opencode/plugin/gui"
import { sessionStats } from "../../core/stats"
import { ContextStatsCard, TokenStatsCard } from "../cards/StatsCards"
import { CurrentContextCard } from "../cards/CurrentContextCard"
import { ERROR_COLOR } from "../charts/palette"

/**
 * The Context panel: current window composition, token totals, and session counts and cost.
 * Everything is read where it is used, because the panel stays mounted across sessions.
 */
export function ContextPanel(props: { readonly ctx: Context; readonly panel: PanelProps }): JSX.Element {
  const ctx = props.ctx
  const data = () => props.panel.session.server.data
  const sessionID = () => props.panel.session.id

  // Messages may not be synced for this session yet; `list` stays empty until `sync` resolves.
  const sync = createLatest(
    () => props.panel.session.key,
    () => data().session.message.sync(sessionID()),
  )

  const messages = () => data().session.message.list(sessionID())
  const stats = createMemo(() => sessionStats(messages()))

  const [refreshes, setRefreshes] = createSignal(0)
  // The key changes with the session, the step and compaction counts and manual refreshes, not with streamed tokens.
  const usage = createLatest(
    () => `${props.panel.session.key}|${stats().steps}|${stats().compactions}|${refreshes()}`,
    async (_key, signal) => {
      const id = sessionID()
      // `topItems` is left out (the server rejects 0) and `includeText` is never set: no content reaches the panel.
      return { id, info: await ctx.client.experimental.session.contextUsage({ sessionID: id }, { signal }) }
    },
  )
  // `latest` outlives a session switch; ignore it when it belongs to another session.
  const current = () => (usage.latest?.id === sessionID() ? usage.latest.info : undefined)

  return (
    // The host gives the tab a fixed height and does not scroll it: the panel scrolls itself.
    <div
      style={{
        height: "100%",
        "overflow-y": "auto",
        "box-sizing": "border-box",
        padding: "12px",
        display: "flex",
        "flex-direction": "column",
        gap: "12px",
      }}
    >
      <Show when={sync.error !== undefined}>
        <div style={{ "font-size": "12px", color: ERROR_COLOR }}>{ctx.t("messages.error")}</div>
      </Show>
      <CurrentContextCard
        ctx={ctx}
        usage={current()}
        loading={usage.loading}
        error={usage.error}
        onRefresh={() => setRefreshes((n) => n + 1)}
      />
      <TokenStatsCard ctx={ctx} stats={stats()} />
      <ContextStatsCard ctx={ctx} stats={stats()} withSubAgents={data().session.cost(sessionID())} />
    </div>
  )
}
