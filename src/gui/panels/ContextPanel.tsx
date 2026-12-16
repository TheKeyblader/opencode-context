import { createMemo, For, Show, type JSX } from "solid-js"
import type { Context, PanelProps, Persisted } from "@opencode/plugin/gui"
import { resolveSettings } from "../../core/settings"
import { ContextStatsCard, TokenStatsCard } from "../cards/StatsCards"
import { CurrentContextCard } from "../cards/CurrentContextCard"
import { CommandsCard } from "../cards/CommandsCard"
import { EventsCard } from "../cards/EventsCard"
import { FleetCard } from "../cards/FleetCard"
import { FilesCard } from "../cards/FilesCard"
import { TimelineCard } from "../cards/TimelineCard"
import { ERROR_COLOR } from "../charts/palette"
import { SETTINGS_PAGE, type StoredSettings } from "../settings"
import { createSessionUsage } from "../usage"

/**
 * The Context panel: the cards the user chose, in the order they chose. Everything is read where it is used, because
 * the panel stays mounted across sessions. Cards read their starting state (open or closed, timeline mode) when they
 * mount, so a changed setting shows the next time the panel opens.
 */
export function ContextPanel(props: {
  readonly ctx: Context
  readonly panel: PanelProps
  readonly prefs: Persisted<StoredSettings, StoredSettings>
}): JSX.Element {
  const ctx = props.ctx
  const session = () => props.panel.session
  const state = createSessionUsage(ctx, session, () => true)
  const settings = createMemo(() => resolveSettings(props.prefs.value))
  // Ids, not objects: a `For` over strings keeps a card mounted when only another card's setting changes.
  const shown = createMemo(() =>
    settings()
      .cards.filter((card) => card.shown)
      .map((card) => card.id),
  )
  const startOpen = (id: string) => settings().cards.find((card) => card.id === id)?.open ?? "closed"
  const opens = (id: string) => startOpen(id) === "open"

  const card = (id: string): JSX.Element => {
    switch (id) {
      case "current":
        return (
          <CurrentContextCard
            ctx={ctx}
            usage={state.usage()}
            loading={state.loading()}
            error={state.error()}
            onRefresh={state.refresh}
          />
        )
      case "timeline":
        return (
          <TimelineCard
            ctx={ctx}
            initial={settings().timeline}
            messages={state.messages()}
            limit={state.usage()?.window.limit}
            trigger={state.usage()?.window.compactionTrigger}
          />
        )
      case "events":
        return <EventsCard ctx={ctx} messages={state.messages()} defaultOpen={opens(id)} />
      case "files":
        return (
          <FilesCard ctx={ctx} messages={state.messages()} directory={session().directory} defaultOpen={opens(id)} />
        )
      case "commands":
        return <CommandsCard ctx={ctx} messages={state.messages()} defaultOpen={opens(id)} />
      case "fleet":
        return <FleetCard ctx={ctx} session={session} startOpen={startOpen(id)} />
      case "tokens":
        return <TokenStatsCard ctx={ctx} stats={state.stats()} />
      case "stats":
        return (
          <ContextStatsCard
            ctx={ctx}
            stats={state.stats()}
            withSubAgents={session().server.data.session.cost(session().id)}
          />
        )
      default:
        return undefined
    }
  }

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
      {/* Panel-level actions stay here, so hiding a card never hides the way to the other tabs or the settings. */}
      <div style={{ display: "flex", "justify-content": "flex-end", "margin-bottom": "-6px" }}>
        <ctx.ui.Tooltip value={ctx.t("browser.open")}>
          <ctx.ui.IconButton
            icon="magnifying-glass"
            label={ctx.t("browser.open")}
            size="small"
            onClick={() => ctx.layout.toggle(`${ctx.id}:browser`, session())}
          />
        </ctx.ui.Tooltip>
        <ctx.ui.Tooltip value={ctx.t("insights.open")}>
          <ctx.ui.IconButton
            icon="window-analytics"
            label={ctx.t("insights.open")}
            size="small"
            onClick={() => ctx.layout.toggle(`${ctx.id}:insights`, session())}
          />
        </ctx.ui.Tooltip>
        <ctx.ui.Tooltip value={ctx.t("settings.open")}>
          <ctx.ui.IconButton
            icon="settings-gear"
            label={ctx.t("settings.open")}
            size="small"
            onClick={() => ctx.layout.settings(SETTINGS_PAGE)}
          />
        </ctx.ui.Tooltip>
      </div>
      <Show when={state.syncError() !== undefined}>
        <div style={{ "font-size": "12px", color: ERROR_COLOR }}>{ctx.t("messages.error")}</div>
      </Show>
      <For
        each={shown()}
        fallback={<div style={{ "font-size": "12px", opacity: 0.7 }}>{ctx.t("settings.allHidden")}</div>}
      >
        {card}
      </For>
    </div>
  )
}
