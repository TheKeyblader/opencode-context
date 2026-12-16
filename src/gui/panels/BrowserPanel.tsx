import { createMemo, createSignal, For, Show, type JSX } from "solid-js"
import type { SessionContextUsageRawInfo, SessionContextUsageRawPart } from "@opencode/client"
import { createLatest, type Context, type PanelProps } from "@opencode/plugin/gui"
import { browseGroups, diffParts } from "../../core/browser"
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
    last = { id: current.id, parts: info.parts }
    return { id: current.id, info, diff }
  })
  // `latest` outlives a session switch; ignore it when it belongs to another session.
  const result = () => (raw.latest?.id === session().id ? raw.latest : undefined)
  const groups = createMemo(() => browseGroups(result()?.info.parts ?? []))
  const total = () => groups().reduce((sum, group) => sum + group.tokens, 0)

  // One request with the prompt text per raw result; the promise dies with the result it belongs to.
  const prompts = new WeakMap<SessionContextUsageRawInfo, Promise<Map<number, { title: string; text: string }>>>()
  const loadPrompt = (info: SessionContextUsageRawInfo) => {
    let promise = prompts.get(info)
    if (!promise) {
      promise = ctx.client.experimental.session
        .contextRaw({ sessionID: info.sessionID, includePrompt: true })
        .then(
          (full) =>
            new Map(
              full.parts.flatMap((part) =>
                part.text === undefined ? [] : [[part.index, { title: part.title, text: part.text }] as const],
              ),
            ),
        )
      prompts.set(info, promise)
      promise.catch(() => prompts.delete(info))
    }
    return promise
  }

  // Open groups and items share one set; `undefined` means the default (only the largest group open).
  const [opened, setOpened] = createSignal<ReadonlySet<string> | undefined>()
  const isOpen = (id: string) => {
    const set = opened()
    return set ? set.has(id) : id === [...groups()].sort((a, b) => b.tokens - a.tokens)[0]?.id
  }
  const toggle = (id: string) => {
    const set = new Set(
      opened() ??
        groups()
          .filter((g) => isOpen(g.id))
          .map((g) => g.id),
    )
    if (!set.delete(id)) set.add(id)
    setOpened(set)
  }
  const [limits, setLimits] = createSignal<Readonly<Record<string, number>>>({})
  const view: BrowserView = {
    session,
    info: () => result()?.info,
    loadPrompt,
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
          <For each={groups()}>{(group) => <GroupSection ctx={ctx} group={group} total={total()} view={view} />}</For>
        </Show>
      </Card>
    </div>
  )
}
