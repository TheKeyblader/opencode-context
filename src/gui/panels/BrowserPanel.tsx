import { createEffect, createMemo, createSignal, For, on, Show, type JSX } from "solid-js"
import type { SessionContextUsageRawPart } from "@opencode/client"
import { createLatest, type Context, type PanelProps } from "@opencode/plugin/gui"
import { browseGroups, diffParts, type BrowseGroup } from "../../core/browser"
import { Card } from "../cards/Card"
import { GroupSection, PAGE, type BrowserView } from "../browser/GroupSection"
import { ERROR_COLOR } from "../charts/palette"
import { createSessionUsage } from "../usage"

/**
 * The Context browser: every part of the prompt, by category, largest first, with its content on demand.
 * Titles and content are shown to the user and kept in memory only while shown; nothing is stored or logged.
 */
export function BrowserPanel(props: { readonly ctx: Context; readonly panel: PanelProps }): JSX.Element {
  const ctx = props.ctx
  const ui = ctx.ui
  const session = () => props.panel.session
  // Only for the step and compaction counts that drive refreshes (and the message sync they depend on).
  const state = createSessionUsage(ctx, session, () => true)

  const [refreshes, setRefreshes] = createSignal(0)
  const target = createMemo(
    () => ({
      id: session().id,
      tag: `${session().key}|${state.stats().steps}|${state.stats().compactions}|${refreshes()}`,
    }),
    undefined,
    { equals: (a, b) => a.tag === b.tag },
  )
  // The previous fetch, for the "since the previous refresh" diff; it lives as long as the panel.
  let last: { id: string; parts: ReadonlyArray<SessionContextUsageRawPart> } | undefined
  const raw = createLatest(target, async (current, signal) => {
    const info = await ctx.client.experimental.session.contextRaw({ sessionID: current.id }, { signal })
    const diff = last?.id === current.id ? diffParts(last.parts, info.parts) : undefined
    // Only a reply that is still the shown one becomes the baseline, not one a newer request has superseded.
    if (!signal.aborted && session().id === current.id) last = { id: current.id, parts: info.parts }
    return { id: current.id, info, diff }
  })
  // `latest` outlives a session switch; ignore it when it belongs to another session.
  const result = () => (raw.latest?.id === session().id ? raw.latest : undefined)
  const groups = createMemo(() => browseGroups(result()?.info.parts ?? []))
  const total = () => groups().reduce((sum, group) => sum + group.tokens, 0)
  // Rows are looked up by id and key, so a refresh swaps the data without remounting what is on screen.
  const groupIDs = createMemo(() => groups().map((group) => group.id))
  const groupByID = createMemo(() => new Map(groups().map((group) => [group.id as string, group])))
  const partByKey = createMemo(
    () => new Map(groups().flatMap((group) => group.items.map((item) => [item.key, item.part] as const))),
  )
  const largest = createMemo(
    () => groups().reduce<BrowseGroup | undefined>((a, b) => (a && a.tokens >= b.tokens ? a : b), undefined)?.id,
  )

  // Asks again with the prompt included, keeps the one part's text and lets the (large) response go.
  const fetchText = async (part: SessionContextUsageRawPart, signal: AbortSignal) => {
    const full = await ctx.client.experimental.session.contextRaw(
      { sessionID: session().id, includePrompt: true },
      { signal },
    )
    return full.parts.find((p) => p.index === part.index && p.title === part.title)?.text
  }

  // Open groups and items share one set, keyed by group id and part key; `undefined` means the default (the largest
  // group open).
  const [opened, setOpened] = createSignal<ReadonlySet<string> | undefined>()
  const isOpen = (id: string) => {
    const set = opened()
    return set ? set.has(id) : id === largest()
  }
  const toggle = (id: string) => {
    const set = new Set(opened() ?? (largest() === undefined ? [] : [largest()!]))
    if (!set.delete(id)) set.add(id)
    setOpened(set)
  }
  const [limits, setLimits] = createSignal<Readonly<Record<string, number>>>({})
  createEffect(
    on(
      () => session().key,
      () => {
        setOpened(undefined)
        setLimits({})
      },
      { defer: true },
    ),
  )
  const view: BrowserView = {
    session,
    fetchText,
    group: (id) => groupByID().get(id),
    part: (key) => partByKey().get(key),
    isOpen,
    toggle,
    limit: (id) => limits()[id] ?? PAGE,
    more: (id) => setLimits({ ...limits(), [id]: (limits()[id] ?? PAGE) + PAGE }),
    change: (key) => result()?.diff?.get(key),
  }

  return (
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
      <Card
        title={ctx.t("browser.title")}
        actions={
          <ui.Tooltip value={ctx.t("action.refresh")}>
            <ui.IconButton
              icon="outline-rotate-clockwise"
              label={ctx.t("action.refresh")}
              size="small"
              busy={raw.loading && result() !== undefined}
              onClick={() => setRefreshes((n) => n + 1)}
            />
          </ui.Tooltip>
        }
      >
        <Show when={raw.error !== undefined}>
          <div style={{ "font-size": "12px", color: ERROR_COLOR }}>{ctx.t("browser.error")}</div>
        </Show>
        <Show
          when={result()}
          fallback={
            <Show when={raw.loading}>
              <ui.Loader size="large" />
            </Show>
          }
        >
          {/* Keyed on the session: another session's items start closed, with no content carried over. */}
          <Show when={session().key} keyed>
            {(_key: string) => (
              <For each={groupIDs()}>{(id) => <GroupSection ctx={ctx} id={id} total={total()} view={view} />}</For>
            )}
          </Show>
        </Show>
      </Card>
    </div>
  )
}
