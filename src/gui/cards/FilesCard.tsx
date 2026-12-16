import { createMemo, createSignal, For, Show, type JSX } from "solid-js"
import type { SessionMessageInfo } from "@opencode/client"
import type { Context } from "@opencode/plugin/gui"
import { fileActivity, type FileEntry } from "../../core/files"
import { formatClock } from "../../core/format"
import { ERROR_COLOR, SUBTLE, TIMELINE_COLORS } from "../charts/palette"
import { Card } from "./Card"
import { Segmented } from "./Segmented"

type Filter = "all" | "read" | "write" | "edit" | "search"

/** Files and searches shown before "Show all". */
const FILES = 30
const SEARCHES = 10

const muted: JSX.CSSProperties = { "font-size": "11px", opacity: 0.6, "font-variant-numeric": "tabular-nums" }

/** A path that cuts its start, not its end, when too long: the file name matters most. Full path on hover. */
function Path(props: { readonly path: string; readonly dim?: boolean }): JSX.Element {
  return (
    <span
      title={props.path}
      style={{
        flex: 1,
        "min-width": 0,
        overflow: "hidden",
        "text-overflow": "ellipsis",
        "white-space": "nowrap",
        direction: "rtl",
        "text-align": "left",
        opacity: props.dim ? 0.6 : 1,
      }}
    >
      <bdi>{props.path}</bdi>
    </span>
  )
}

function Badge(props: { readonly label: string; readonly count: number }): JSX.Element {
  return (
    <Show when={props.count > 0}>
      <span style={{ ...muted, opacity: 0.9, background: SUBTLE, "border-radius": "4px", padding: "0 4px" }}>
        {props.label} {props.count}
      </span>
    </Show>
  )
}

/**
 * Which files the agent read, wrote, edited and searched, from the tool calls of the stored messages. Paths are shown
 * to the user only; file content, search patterns, patches and edit strings are never read into this view.
 */
export function FilesCard(props: {
  readonly ctx: Context
  readonly messages: ReadonlyArray<SessionMessageInfo>
  readonly directory: string
  /** Whether the card starts open; the setting decides. */
  readonly defaultOpen?: boolean
}): JSX.Element {
  const t = (key: string, params?: Record<string, string | number>) => props.ctx.t(key, params)
  const [filter, setFilter] = createSignal<Filter>("all")
  const [all, setAll] = createSignal(false)
  const activity = createMemo(() => fileActivity(props.messages, props.directory))
  const files = createMemo(() => {
    const kind = filter()
    const keep: Record<Filter, (file: FileEntry) => boolean> = {
      all: () => true,
      read: (file) => file.reads > 0,
      write: (file) => file.writes > 0,
      edit: (file) => file.edits > 0,
      search: () => false,
    }
    return activity().files.filter(keep[kind])
  })
  const searches = () => (filter() === "all" || filter() === "search" ? activity().searches : [])
  const shownFiles = () => (all() ? files() : files().slice(0, FILES))
  const shownSearches = () => (all() ? searches() : searches().slice(0, SEARCHES))
  const truncated = () => files().length > FILES || searches().length > SEARCHES
  const option = (value: Filter) => ({ value, label: t(`files.filter.${value}`) })

  return (
    <Card
      title={t("card.filesCount", { count: activity().files.length })}
      collapsible
      defaultOpen={props.defaultOpen ?? false}
    >
      <Segmented
        value={filter()}
        onChange={setFilter}
        options={(["all", "read", "write", "edit", "search"] as const).map(option)}
      />
      <Show
        when={files().length + searches().length > 0}
        fallback={<div style={{ "font-size": "12px", opacity: 0.7 }}>{t("files.empty")}</div>}
      >
        <For each={shownFiles()}>
          {(file) => (
            <div style={{ display: "flex", "align-items": "center", gap: "6px", "font-size": "12px" }}>
              <Path path={file.path} dim={file.reads + file.writes + file.edits === 0} />
              <Badge label="R" count={file.reads} />
              <Badge label="W" count={file.writes} />
              <Badge label="E" count={file.edits} />
              <Show when={file.errors > 0}>
                <span style={muted}>{props.ctx.plural("files.errors", file.errors)}</span>
              </Show>
              <Show when={file.additions + file.deletions > 0}>
                <span style={{ ...muted, opacity: 1 }}>
                  <span style={{ color: TIMELINE_COLORS.down }}>+{file.additions}</span>{" "}
                  <span style={{ color: ERROR_COLOR }}>−{file.deletions}</span>
                </span>
              </Show>
              <span style={muted}>{formatClock(file.lastTime)}</span>
            </div>
          )}
        </For>
        <Show when={shownSearches().length > 0}>
          <div style={{ ...muted, "margin-top": "4px", "text-transform": "uppercase" }}>{t("files.searches")}</div>
          <For each={shownSearches()}>
            {(search) => (
              <div
                style={{
                  display: "flex",
                  "align-items": "center",
                  gap: "6px",
                  "font-size": "12px",
                  opacity: search.failed ? 0.5 : 1,
                }}
                title={search.failed ? t("files.searchFailed") : undefined}
              >
                <span style={muted}>{search.tool}</span>
                <Path path={search.path} />
                <Show when={search.matches !== undefined}>
                  <span style={muted}>{props.ctx.plural("files.matches", search.matches!)}</span>
                </Show>
                <span style={muted}>{formatClock(search.time)}</span>
              </div>
            )}
          </For>
        </Show>
        <Show when={truncated()}>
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
            {all() ? t("events.less") : t("events.all", { count: files().length + searches().length })}
          </button>
        </Show>
      </Show>
    </Card>
  )
}
