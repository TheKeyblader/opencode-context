import { Show, type JSX } from "solid-js"
import type { Context, PanelProps } from "@opencode/plugin/gui"
import { ContextStatsCard, TokenStatsCard } from "../cards/StatsCards"
import { CurrentContextCard } from "../cards/CurrentContextCard"
import { CommandsCard } from "../cards/CommandsCard"
import { EventsCard } from "../cards/EventsCard"
import { FleetCard } from "../cards/FleetCard"
import { FilesCard } from "../cards/FilesCard"
import { TimelineCard } from "../cards/TimelineCard"
import { ERROR_COLOR } from "../charts/palette"
import { createSessionUsage } from "../usage"

/**
 * The Context panel: current window composition, token totals, and session counts and cost.
 * Everything is read where it is used, because the panel stays mounted across sessions.
 */
export function ContextPanel(props: { readonly ctx: Context; readonly panel: PanelProps }): JSX.Element {
  const ctx = props.ctx
  const session = () => props.panel.session
  const state = createSessionUsage(ctx, session, () => true)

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
      <Show when={state.syncError() !== undefined}>
        <div style={{ "font-size": "12px", color: ERROR_COLOR }}>{ctx.t("messages.error")}</div>
      </Show>
      <CurrentContextCard
        ctx={ctx}
        usage={state.usage()}
        loading={state.loading()}
        error={state.error()}
        onRefresh={state.refresh}
        onBrowse={() => ctx.layout.toggle(`${ctx.id}:browser`, session())}
        onInsights={() => ctx.layout.toggle(`${ctx.id}:insights`, session())}
      />
      <TimelineCard
        ctx={ctx}
        messages={state.messages()}
        limit={state.usage()?.window.limit}
        trigger={state.usage()?.window.compactionTrigger}
      />
      <EventsCard ctx={ctx} messages={state.messages()} />
      <FilesCard ctx={ctx} messages={state.messages()} directory={session().directory} />
      <CommandsCard ctx={ctx} messages={state.messages()} />
      <FleetCard ctx={ctx} session={session} />
      <TokenStatsCard ctx={ctx} stats={state.stats()} />
      <ContextStatsCard
        ctx={ctx}
        stats={state.stats()}
        withSubAgents={session().server.data.session.cost(session().id)}
      />
    </div>
  )
}
