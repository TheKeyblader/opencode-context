import { For, Show, type JSX } from "solid-js"
import type { Context } from "@opencode/plugin/gui"
import { partKey, type BrowseGroup, type PartChange } from "../../core/browser"
import { formatPercent, formatTokens } from "../../core/format"
import { groupColor, segmentColor } from "../charts/palette"
import { ItemContent, type ContentSource } from "./ItemContent"

/** Items shown per group before "Show more". */
export const PAGE = 50

/** What the group list needs from the panel; every member is read where it is used. */
export interface BrowserView extends ContentSource {
  readonly isOpen: (id: string) => boolean
  readonly toggle: (id: string) => void
  readonly limit: (id: string) => number
  readonly more: (id: string) => void
  readonly change: (key: string) => PartChange | undefined
}

const figures: JSX.CSSProperties = { "font-variant-numeric": "tabular-nums", "white-space": "nowrap" }

/** One category: a collapsible header, and its items (largest first) with on-demand content. */
export function GroupSection(props: {
  readonly ctx: Context
  readonly group: BrowseGroup
  readonly total: number
  readonly view: BrowserView
}): JSX.Element {
  const t = (key: string) => props.ctx.t(key)
  const id = () => props.group.id
  const shown = () => props.group.items.slice(0, props.view.limit(id()))
  const badge = (key: string) => {
    const change = props.view.change(key)
    if (change === undefined) return undefined
    return change === "new" ? t("browser.new") : `+${formatTokens(change.grew)}`
  }

  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "4px" }}>
      <button
        type="button"
        aria-expanded={props.view.isOpen(id())}
        onClick={() => props.view.toggle(id())}
        style={{
          display: "flex",
          "align-items": "center",
          gap: "6px",
          padding: "4px 0",
          border: "none",
          background: "transparent",
          color: "inherit",
          font: "inherit",
          "font-size": "12px",
          "font-weight": "600",
          cursor: "pointer",
          "text-align": "left",
        }}
      >
        <span style={{ width: "10px", opacity: 0.7 }}>{props.view.isOpen(id()) ? "▾" : "▸"}</span>
        <span
          style={{
            width: "10px",
            height: "10px",
            "border-radius": "2px",
            background: groupColor(props.group.group),
          }}
        />
        <span style={{ flex: 1 }}>{t(props.group.label)}</span>
        <span style={figures}>
          {formatTokens(props.group.tokens)} · {formatPercent(props.total > 0 ? props.group.tokens / props.total : 0)}
        </span>
      </button>
      <Show when={props.view.isOpen(id())}>
        <For each={shown()}>
          {(part) => {
            const key = partKey(part)
            return (
              <div style={{ display: "flex", "flex-direction": "column", gap: "6px", "padding-left": "16px" }}>
                <button
                  type="button"
                  title={part.title}
                  aria-expanded={props.view.isOpen(key)}
                  onClick={() => props.view.toggle(key)}
                  style={{
                    display: "flex",
                    "align-items": "center",
                    gap: "8px",
                    padding: "2px 0",
                    border: "none",
                    background: "transparent",
                    color: "inherit",
                    font: "inherit",
                    "font-size": "12px",
                    cursor: "pointer",
                    "text-align": "left",
                    "border-left": `3px solid ${segmentColor(props.group.id)}`,
                    "padding-left": "6px",
                  }}
                >
                  <span style={{ flex: 1, overflow: "hidden", "text-overflow": "ellipsis", "white-space": "nowrap" }}>
                    {part.title}
                  </span>
                  <Show when={badge(key)}>
                    {(text) => <span style={{ "font-size": "10px", color: segmentColor("files") }}>{text()}</span>}
                  </Show>
                  <span style={{ "font-size": "11px", opacity: 0.6 }}>{t(`browser.role.${part.role}`)}</span>
                  <span style={figures}>{formatTokens(part.tokens)}</span>
                  <span style={{ ...figures, "font-size": "11px", opacity: 0.6 }}>
                    {props.ctx.plural("browser.chars", part.chars, { formatted: formatTokens(part.chars) })}
                  </span>
                </button>
                <Show when={props.view.isOpen(key)}>
                  <ItemContent ctx={props.ctx} part={part} source={props.view} />
                </Show>
              </div>
            )
          }}
        </For>
        <Show when={props.group.items.length > props.view.limit(id())}>
          <button
            type="button"
            onClick={() => props.view.more(id())}
            style={{
              "align-self": "flex-start",
              "margin-left": "16px",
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
            {props.ctx.t("browser.more", { count: props.group.items.length - props.view.limit(id()) })}
          </button>
        </Show>
      </Show>
    </div>
  )
}
