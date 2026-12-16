import { For, Show, type JSX } from "solid-js"
import type { SessionContextUsageRawPart } from "@opencode/client"
import type { Context } from "@opencode/plugin/gui"
import type { BrowseGroup, PartChange } from "../../core/browser"
import { formatPercent, formatTokens } from "../../core/format"
import { groupColor, segmentColor } from "../charts/palette"
import { ItemContent, type ContentSource } from "./ItemContent"

/** Items shown per group before "Show more". */
export const PAGE = 50

/**
 * What the group list needs from the panel; every member is read where it is used. Groups and parts are looked up by
 * id and key, so rows keep their identity (and their state) when a refresh brings new objects.
 */
export interface BrowserView extends ContentSource {
  readonly group: (id: string) => BrowseGroup | undefined
  readonly part: (key: string) => SessionContextUsageRawPart | undefined
  readonly isOpen: (id: string) => boolean
  readonly toggle: (id: string) => void
  readonly limit: (id: string) => number
  readonly more: (id: string) => void
  readonly change: (key: string) => PartChange | undefined
}

const figures: JSX.CSSProperties = { "font-variant-numeric": "tabular-nums", "white-space": "nowrap" }
const plain: JSX.CSSProperties = {
  border: "none",
  background: "transparent",
  color: "inherit",
  font: "inherit",
  cursor: "pointer",
  "text-align": "left",
}

function ItemRow(props: {
  readonly ctx: Context
  readonly itemKey: string
  readonly color: string
  readonly view: BrowserView
}): JSX.Element {
  const part = () => props.view.part(props.itemKey)
  const badge = () => {
    const change = props.view.change(props.itemKey)
    if (change === undefined) return undefined
    return change === "new" ? props.ctx.t("browser.new") : `+${formatTokens(change.grew)}`
  }
  return (
    <Show when={part()}>
      {(current) => (
        <div style={{ display: "flex", "flex-direction": "column", gap: "6px", "padding-left": "16px" }}>
          <button
            type="button"
            title={current().title}
            aria-expanded={props.view.isOpen(props.itemKey)}
            onClick={() => props.view.toggle(props.itemKey)}
            style={{
              ...plain,
              display: "flex",
              "align-items": "center",
              gap: "8px",
              padding: "2px 0 2px 6px",
              "font-size": "12px",
              "border-left": `3px solid ${props.color}`,
            }}
          >
            <span style={{ flex: 1, overflow: "hidden", "text-overflow": "ellipsis", "white-space": "nowrap" }}>
              {current().title}
            </span>
            <Show when={badge()}>
              {(text) => <span style={{ "font-size": "10px", color: segmentColor("files") }}>{text()}</span>}
            </Show>
            <span style={{ "font-size": "11px", opacity: 0.6 }}>{props.ctx.t(`browser.role.${current().role}`)}</span>
            <span style={figures}>{formatTokens(current().tokens)}</span>
            <span style={{ ...figures, "font-size": "11px", opacity: 0.6 }}>
              {props.ctx.plural("browser.chars", current().chars, { formatted: formatTokens(current().chars) })}
            </span>
          </button>
          <Show when={props.view.isOpen(props.itemKey)}>
            <ItemContent ctx={props.ctx} itemKey={props.itemKey} part={current()} source={props.view} />
          </Show>
        </div>
      )}
    </Show>
  )
}

/** One category: a collapsible header, and its items (largest first) with on-demand content. */
export function GroupSection(props: {
  readonly ctx: Context
  readonly id: string
  readonly total: number
  readonly view: BrowserView
}): JSX.Element {
  const group = () => props.view.group(props.id)
  // Keys, not items: a `For` over strings keeps each row alive while the objects behind them are replaced.
  const keys = () =>
    group()
      ?.items.slice(0, props.view.limit(props.id))
      .map((item) => item.key) ?? []
  const hidden = () => (group()?.items.length ?? 0) - props.view.limit(props.id)

  return (
    <Show when={group()}>
      {(current) => (
        <div style={{ display: "flex", "flex-direction": "column", gap: "4px" }}>
          <button
            type="button"
            aria-expanded={props.view.isOpen(props.id)}
            onClick={() => props.view.toggle(props.id)}
            style={{
              ...plain,
              display: "flex",
              "align-items": "center",
              gap: "6px",
              padding: "4px 0",
              "font-size": "12px",
              "font-weight": "600",
            }}
          >
            <span style={{ width: "10px", opacity: 0.7 }}>{props.view.isOpen(props.id) ? "▾" : "▸"}</span>
            <span
              style={{
                width: "10px",
                height: "10px",
                "border-radius": "2px",
                background: groupColor(current().group),
              }}
            />
            <span style={{ flex: 1 }}>{props.ctx.t(current().label)}</span>
            <span style={figures}>
              {formatTokens(current().tokens)} · {formatPercent(props.total > 0 ? current().tokens / props.total : 0)}
            </span>
          </button>
          <Show when={props.view.isOpen(props.id)}>
            <For each={keys()}>
              {(key) => <ItemRow ctx={props.ctx} itemKey={key} color={segmentColor(current().id)} view={props.view} />}
            </For>
            <Show when={hidden() > 0}>
              <button
                type="button"
                onClick={() => props.view.more(props.id)}
                style={{
                  ...plain,
                  "align-self": "flex-start",
                  "margin-left": "16px",
                  "font-size": "11px",
                  opacity: 0.8,
                  "text-decoration": "underline",
                }}
              >
                {props.ctx.t("browser.more", { count: hidden() })}
              </button>
            </Show>
          </Show>
        </div>
      )}
    </Show>
  )
}
