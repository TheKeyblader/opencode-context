import { createMemo, createSignal, For, Show, type JSX } from "solid-js"
import { createLatest, type Context, type MountedSession } from "@opencode/plugin/gui"
import type { StartOpen } from "../../core/settings"
import { fleetTree, lastPrompt, type FleetInput } from "../../core/fleet"
import { formatSeconds, formatTokens, formatUSD } from "../../core/format"
import { groupColor, ERROR_COLOR } from "../charts/palette"
import { Card } from "./Card"

const muted: JSX.CSSProperties = { "font-size": "11px", opacity: 0.6, "font-variant-numeric": "tabular-nums" }

/**
 * The sub-agents of the session as a tree: status, task title, agent and model, last context size, cost and duration.
 * Titles are the task descriptions the parent gave; a sub-agent's prompt and messages are never shown. Clicking a row
 * opens that session in its own tab (`ctx.tabs.open`; the router API only reports the path and cannot navigate).
 */
export function FleetCard(props: {
  readonly ctx: Context
  readonly session: () => MountedSession
  /** `auto` opens the card when the session has sub-agents; the setting decides. */
  readonly startOpen?: StartOpen
}): JSX.Element {
  const t = (key: string, params?: Record<string, string | number>) => props.ctx.t(key, params)
  const data = () => props.session().server.data.session

  // The family is only known once the children are synced; reading it before would show an empty fleet. As in
  // `usage.ts`, the memo keeps one target per session so the fetch gets the session it was started for.
  const syncTarget = createMemo(
    () => {
      const session = props.session()
      return { key: session.key, id: session.id, data: session.server.data }
    },
    undefined,
    { equals: (a, b) => a.key === b.key },
  )
  const sync = createLatest(syncTarget, async (target) => {
    await target.data.session.sync(target.id, { children: true })
    return true
  })
  const ready = () => sync.latest === true || sync.error !== undefined

  const fleet = createMemo(() => {
    const d = data()
    const root = props.session().id
    // `family` is the whole family of the root, whichever session it is asked about; `fleetTree` keeps the descendants.
    const inputs = d
      .family(root)
      .filter((id) => id !== root)
      .flatMap((id): FleetInput[] => {
        // Typed as always present, but `store.session.info` fills as sessions load: skip a session until it is in.
        const info = d.get(id) as ReturnType<typeof d.get> | undefined
        if (!info) return []
        return [
          {
            id,
            parentID: info.parentID,
            title: info.title ?? "",
            agent: info.agent ?? "",
            model: info.model?.id ?? "",
            status: d.status(id),
            // Own cost: `d.cost` is the sum over the family for a root, but only the session's own for a child.
            cost: info.cost,
            created: info.time.created,
            updated: info.time.updated,
            lastPrompt: lastPrompt(d.message.list(id)),
          },
        ]
      })
    const rootInfo = d.get(root) as ReturnType<typeof d.get> | undefined
    return fleetTree(root, inputs, rootInfo?.cost ?? 0)
  })

  // Messages of one child at a time, on request: the last page holds the last step, which is all that is needed.
  // "empty": the messages loaded and hold no real step, so loading again would not help.
  const [loading, setLoading] = createSignal<ReadonlyMap<string, "loading" | "failed" | "empty">>(new Map())
  const mark = (id: string, state: "loading" | "failed" | "empty" | undefined) => {
    const next = new Map(loading())
    if (state) next.set(id, state)
    else next.delete(id)
    setLoading(next)
  }
  const load = async (id: string) => {
    mark(id, "loading")
    try {
      await data().message.sync(id)
      mark(id, lastPrompt(data().message.list(id)) === undefined ? "empty" : undefined)
    } catch (error) {
      console.error("context-insights: could not load a sub-agent's messages", error)
      mark(id, "failed")
    }
  }
  const open = (id: string) => props.ctx.tabs.open({ server: props.session().server.id, id }, { focus: true })

  return (
    <Show when={ready()}>
      <Card
        title={t("card.fleetCount", { count: fleet().totals.children })}
        collapsible
        defaultOpen={
          props.startOpen === undefined || props.startOpen === "auto"
            ? fleet().totals.children > 0
            : props.startOpen === "open"
        }
      >
        <Show
          when={fleet().totals.children > 0}
          fallback={<div style={{ "font-size": "12px", opacity: 0.7 }}>{t("fleet.empty")}</div>}
        >
          <div style={{ "font-size": "12px" }}>
            {[
              props.ctx.plural("fleet.children", fleet().totals.children),
              t("fleet.running", { count: fleet().totals.running }),
              t("fleet.total", { cost: formatUSD(fleet().totals.withRoot) }),
            ].join(" · ")}
          </div>
          <For each={fleet().nodes}>
            {(node) => (
              <div
                style={{
                  display: "flex",
                  "align-items": "center",
                  gap: "6px",
                  "padding-left": `${(node.depth - 1) * 14}px`,
                  "font-size": "12px",
                }}
              >
                <button
                  type="button"
                  title={`${node.title || t("fleet.untitled")}\n${node.id}`}
                  onClick={() => open(node.id)}
                  style={{
                    flex: 1,
                    "min-width": 0,
                    display: "flex",
                    "align-items": "center",
                    gap: "8px",
                    padding: "2px 0",
                    border: "none",
                    background: "transparent",
                    color: "inherit",
                    font: "inherit",
                    cursor: "pointer",
                    "text-align": "left",
                  }}
                >
                  <span
                    title={t(`fleet.status.${node.status}`)}
                    style={{
                      width: "8px",
                      height: "8px",
                      "flex-shrink": 0,
                      "border-radius": "50%",
                      background: node.status === "running" ? groupColor("setup") : "currentColor",
                      opacity: node.status === "running" ? 1 : 0.3,
                    }}
                  />
                  <span style={{ flex: 1, "min-width": 0 }}>
                    <div style={{ overflow: "hidden", "text-overflow": "ellipsis", "white-space": "nowrap" }}>
                      {node.title || t("fleet.untitled")}
                    </div>
                    <div style={{ ...muted, overflow: "hidden", "text-overflow": "ellipsis", "white-space": "nowrap" }}>
                      {[node.agent, node.model].filter(Boolean).join(" · ")}
                    </div>
                  </span>
                </button>
                <Show
                  when={node.lastPrompt}
                  fallback={
                    <Show
                      when={loading().get(node.id) !== "empty"}
                      fallback={<span style={muted}>{t("fleet.noSteps")}</span>}
                    >
                      <button
                        type="button"
                        disabled={loading().get(node.id) === "loading"}
                        onClick={() => void load(node.id)}
                        title={t("fleet.loadHint")}
                        style={{
                          ...muted,
                          opacity: 0.9,
                          border: "none",
                          background: "transparent",
                          color: loading().get(node.id) === "failed" ? ERROR_COLOR : "inherit",
                          font: "inherit",
                          "font-size": "11px",
                          cursor: "pointer",
                          "text-decoration": "underline",
                        }}
                      >
                        {loading().get(node.id) === "failed" ? t("fleet.loadFailed") : t("fleet.load")}
                      </button>
                    </Show>
                  }
                >
                  {(prompt) => (
                    <span style={muted} title={t("fleet.lastContext")}>
                      {formatTokens(prompt())}
                    </span>
                  )}
                </Show>
                <span style={muted}>{formatUSD(node.cost)}</span>
                <span style={muted}>
                  {/* A running session's `updated` is not its end: a frozen difference would mislead. */}
                  {node.status === "running"
                    ? "…"
                    : t("fleet.seconds", { seconds: formatSeconds(node.updated - node.created) })}
                </span>
              </div>
            )}
          </For>
        </Show>
      </Card>
    </Show>
  )
}
