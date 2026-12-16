import { createMemo, createSignal, For, Show, type JSX } from "solid-js"
import type { SessionMessageInfo } from "@opencode/client"
import type { Context, IconName } from "@opencode/plugin/gui"
import { contextEvents, type ContextEvent } from "../../core/events"
import { formatClock, formatSeconds, formatTokens } from "../../core/format"
import { Card } from "./Card"

/** Rows shown before "Show all". */
const RECENT = 20

const ICONS: Record<ContextEvent["kind"], IconName> = {
  compaction: "collapse",
  model: "models",
  agent: "task",
  location: "folder",
  injected: "speech-bubble",
  skill: "post-skill",
  shell: "terminal",
}

/**
 * Things that changed the context outside a normal turn, newest first: compactions, model and agent switches, location
 * moves, injected notices, skills and shell commands. Only kinds, statuses, sizes and configuration ids are shown.
 */
export function EventsCard(props: {
  readonly ctx: Context
  readonly messages: ReadonlyArray<SessionMessageInfo>
  /** Whether the card starts open; the setting decides. */
  readonly defaultOpen?: boolean
}): JSX.Element {
  const t = (key: string, params?: Record<string, string | number>) => props.ctx.t(key, params)
  const [all, setAll] = createSignal(false)
  const events = createMemo(() => contextEvents(props.messages))
  const shown = () => (all() ? events() : events().slice(0, RECENT))

  const chars = (count: number) => props.ctx.plural("events.chars", count, { formatted: formatTokens(count) })
  const details = (event: ContextEvent): string => {
    switch (event.kind) {
      case "compaction":
        return [
          t(`events.reason.${event.reason}`),
          t(`events.status.${event.status}`),
          event.tokens === undefined ? undefined : formatTokens(event.tokens),
        ]
          .filter(Boolean)
          .join(" · ")
      case "model":
        return event.previous ? `${event.previous} → ${event.model}` : event.model
      case "agent":
        return event.previous ? `${event.previous} → ${event.agent}` : event.agent
      case "location":
        return ""
      case "injected":
        return `${t(`events.source.${event.source}`)} · +${chars(event.chars)}`
      case "skill":
        return `${event.name} (${event.skill}) · +${chars(event.chars)}`
      case "shell":
        return [
          t(`events.shell.${event.status}`),
          event.exit === undefined ? undefined : t("events.exit", { code: event.exit }),
          event.durationMs === undefined
            ? undefined
            : t("events.seconds", { seconds: formatSeconds(event.durationMs) }),
        ]
          .filter(Boolean)
          .join(" · ")
    }
  }
  const before = (event: ContextEvent) =>
    event.beforeStep === undefined
      ? undefined
      : t("events.before", {
          step: event.beforeStep,
          delta: `${event.delta! > 0 ? "+" : ""}${formatTokens(event.delta!)}`,
        })

  return (
    <Card
      title={t("card.eventsCount", { count: events().length })}
      collapsible
      defaultOpen={props.defaultOpen ?? false}
    >
      <Show
        when={events().length > 0}
        fallback={<div style={{ "font-size": "12px", opacity: 0.7 }}>{t("events.empty")}</div>}
      >
        <For each={shown()}>
          {(event) => (
            <div style={{ display: "flex", gap: "8px", "align-items": "flex-start", "font-size": "12px" }}>
              <span style={{ opacity: 0.7, "margin-top": "1px" }}>
                <props.ctx.ui.Icon name={ICONS[event.kind]} size="small" />
              </span>
              <div style={{ flex: 1, "min-width": 0 }}>
                <div style={{ display: "flex", gap: "6px" }}>
                  <span style={{ "font-weight": "600" }}>{t(`events.kind.${event.kind}`)}</span>
                  <span
                    title={details(event)}
                    style={{
                      flex: 1,
                      "min-width": 0,
                      opacity: 0.8,
                      overflow: "hidden",
                      "text-overflow": "ellipsis",
                      "white-space": "nowrap",
                    }}
                  >
                    {details(event)}
                  </span>
                </div>
                <Show when={before(event)}>
                  {(text) => (
                    <div style={{ "font-size": "11px", opacity: 0.6, "font-variant-numeric": "tabular-nums" }}>
                      {text()}
                    </div>
                  )}
                </Show>
              </div>
              <span style={{ "font-size": "11px", opacity: 0.6, "font-variant-numeric": "tabular-nums" }}>
                {formatClock(event.time)}
              </span>
            </div>
          )}
        </For>
        <Show when={events().length > RECENT}>
          <button
            type="button"
            onClick={() => setAll(!all())}
            style={{
              "align-self": "flex-start",
              border: "none",
              background: "transparent",
              color: "inherit",
              font: "inherit",
              "font-size": "11px",
              opacity: 0.8,
              cursor: "pointer",
              "text-decoration": "underline",
            }}
          >
            {all() ? t("events.less") : t("events.all", { count: events().length })}
          </button>
        </Show>
      </Show>
    </Card>
  )
}
