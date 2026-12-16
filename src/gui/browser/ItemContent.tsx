import { Show, type JSX } from "solid-js"
import type { SessionContextUsageRawInfo, SessionContextUsageRawPart } from "@opencode/client"
import { createLatest, type Context, type MountedSession } from "@opencode/plugin/gui"
import { clip, resolveMessagePart } from "../../core/browser"
import { ERROR_COLOR, SUBTLE } from "../charts/palette"

/** Characters shown per block before the rest is cut. */
const MAX_CHARS = 20_000

/** What an item needs from the panel. */
export interface ContentSource {
  readonly session: () => MountedSession
  /** The current raw result, or undefined before the first one. */
  readonly info: () => SessionContextUsageRawInfo | undefined
  /**
   * Text of system and tool slices by part index (with the title, to detect a prompt that moved), fetched on demand.
   */
  readonly loadPrompt: (info: SessionContextUsageRawInfo) => Promise<Map<number, { title: string; text: string }>>
}

function Block(props: { readonly ctx: Context; readonly label?: string; readonly text: string }): JSX.Element {
  const shown = () => clip(props.text, MAX_CHARS)
  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "4px" }}>
      <Show when={props.label}>
        <div style={{ "font-size": "11px", opacity: 0.7 }}>{props.label}</div>
      </Show>
      <pre
        style={{
          margin: 0,
          padding: "8px",
          "max-height": "240px",
          overflow: "auto",
          "white-space": "pre-wrap",
          "word-break": "break-word",
          "font-family": "monospace",
          "font-size": "11px",
          background: SUBTLE,
          "border-radius": "6px",
        }}
      >
        {shown().text}
      </pre>
      <Show when={shown().omitted > 0}>
        <div style={{ "font-size": "11px", opacity: 0.7 }}>
          {props.ctx.t("browser.truncated", { count: shown().omitted })}
        </div>
      </Show>
    </div>
  )
}

/**
 * Content of one expanded item, read-only. Message parts come from the GUI's store; system and tool slices are
 * fetched once per refresh. Nothing is kept after the item is collapsed (this component unmounts).
 */
export function ItemContent(props: {
  readonly ctx: Context
  readonly part: SessionContextUsageRawPart
  readonly source: ContentSource
}): JSX.Element {
  const t = (key: string) => props.ctx.t(key)
  const fromMessage = () => {
    const session = props.source.session()
    const ref = props.part.ref
    if (props.part.slot !== "messages" || !ref?.messageID) return undefined
    return resolveMessagePart(session.server.data.session.message.get(session.id, ref.messageID), ref)
  }
  const prompt = createLatest(
    () => props.part.slot !== "messages" && props.source.info(),
    async (info) => {
      const hit = (await props.source.loadPrompt(info)).get(props.part.index)
      return hit?.title === props.part.title ? hit.text : undefined
    },
  )
  const unavailable = <div style={{ "font-size": "11px", opacity: 0.7 }}>{t("browser.unavailable")}</div>

  return (
    <Show
      when={props.part.slot === "messages"}
      fallback={
        <Show
          when={prompt.latest !== undefined}
          fallback={
            <Show
              when={prompt.error === undefined}
              fallback={<div style={{ "font-size": "11px", color: ERROR_COLOR }}>{t("browser.error")}</div>}
            >
              <Show when={prompt.loading} fallback={unavailable}>
                <props.ctx.ui.Loader size="small" />
              </Show>
            </Show>
          }
        >
          <Block ctx={props.ctx} text={prompt.latest ?? ""} />
        </Show>
      }
    >
      <Show when={fromMessage()} fallback={unavailable}>
        {(resolved) => (
          <Show when={resolved().kind === "tool"} fallback={<Block ctx={props.ctx} text={resolved().text ?? ""} />}>
            <Block ctx={props.ctx} label={t("browser.input")} text={resolved().input ?? ""} />
            <Show when={resolved().output}>
              {(output) => <Block ctx={props.ctx} label={t("browser.output")} text={output()} />}
            </Show>
          </Show>
        )}
      </Show>
    </Show>
  )
}
