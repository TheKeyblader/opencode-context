import { createResource, createSignal, type JSX } from "solid-js"
import type { Context, PanelProps } from "@opencode/plugin/gui"
import { lastAssistantWithUsage } from "@opencode/client/solid"
import { describeShape } from "../../core/shape"
import { ContextInsights } from "../../rpc"

const box: JSX.CSSProperties = {
  padding: "12px",
  "font-size": "12px",
  display: "flex",
  "flex-direction": "column",
  gap: "8px",
}
const heading: JSX.CSSProperties = { "font-weight": "600", "margin-top": "8px" }

/** Output of `status`; JSON Schema outputs are `unknown` in TypeScript, so the GUI narrows them. */
interface Status {
  readonly version: string
  readonly probe: boolean
  readonly captured: number
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Phase 0 panel: proves the GUI part loads and shows the shapes (never the text) of the session data the GUI can read.
 * Everything is read where it is used, because the panel stays mounted across sessions.
 */
export function ContextPanel(props: { readonly ctx: Context; readonly panel: PanelProps }): JSX.Element {
  const ctx = props.ctx
  const data = () => props.panel.session.server.data
  const sessionID = () => props.panel.session.id

  // Phase 0 only: resources resolve to `string | value` so errors show inline; real cards will model errors properly.
  const [status] = createResource(
    () => props.panel.session.key,
    async () => {
      try {
        return (await ctx.client.rpc(ContextInsights).status({})) as Status
      } catch (error) {
        return message(error)
      }
    },
  )

  // Messages may not be synced for this session yet; `list` stays empty until `sync` resolves.
  const [sync] = createResource(
    () => [props.panel.session.key, sessionID(), data()] as const,
    async ([, id, d]) => {
      try {
        await d.session.message.sync(id)
        return ""
      } catch (error) {
        return message(error)
      }
    },
  )

  const [usage, { refetch }] = createResource(
    () => props.panel.session.key,
    async () => {
      try {
        // Numbers only are rendered; `includeText` is never set. `topItems` must be >= 1 when given: the server
        // rejects 0, which the type does not say.
        return await ctx.client.experimental.session.contextUsage({ sessionID: sessionID() })
      } catch (error) {
        return message(error)
      }
    },
  )

  const infoKeys = () => Object.keys(info() ?? {})
  const info = () => data().session.get(sessionID()) as unknown as Record<string, unknown> | undefined
  const messages = () => data().session.message.list(sessionID())
  const tokens = () => lastAssistantWithUsage(messages())?.tokens
  const parentField = () => {
    const record = info()
    if (!record) return undefined
    const key = Object.keys(record).find((k) => /parent/i.test(k))
    return key === undefined ? "none" : `${key} (${record[key] ? "set" : "empty"})`
  }

  const [recorded, setRecorded] = createSignal<string>("")
  const record = async () => {
    try {
      const id = sessionID()
      const client = ctx.client.experimental.session
      const attempt = async <T,>(call: () => Promise<T>) => {
        try {
          return await call()
        } catch (error) {
          return { error: message(error) }
        }
      }
      const shape = describeShape({
        info: info(),
        messages: messages(),
        background: props.panel.session.background,
        contextUsage: await attempt(() => client.contextUsage({ sessionID: id })),
        contextRaw: await attempt(() => client.contextRaw({ sessionID: id })),
      })
      const result = await ctx.client.rpc(ContextInsights).recordProbe({ name: "session-data", shape })
      setRecorded((result as { written: boolean }).written ? "written" : "not written (probe is off)")
    } catch (error) {
      setRecorded(message(error))
    }
  }

  return (
    <div style={box}>
      <div style={{ "font-weight": "700", "font-size": "14px" }}>{ctx.t("context.title")}</div>

      <div style={heading}>{ctx.t("context.rpc")}</div>
      <div>
        {(() => {
          const value = status()
          if (value === undefined) return "…"
          if (typeof value === "string") return `error: ${value}`
          return `v${value.version}, probe ${value.probe ? "on" : "off"}, captured ${value.captured}`
        })()}
      </div>

      <div style={heading}>{ctx.t("context.session")}</div>
      <div>info keys: {infoKeys().join(", ") || "none"}</div>
      <div>parent field: {parentField() ?? "n/a"}</div>
      <div>messages: {messages().length}</div>
      <div>{sync() ? `message sync error: ${sync()}` : ""}</div>
      <div>tokens: {JSON.stringify(tokens() ?? null)}</div>
      <div>cost: {data().session.cost(sessionID())}</div>
      <div>background tasks: {props.panel.session.background.length}</div>

      <div style={heading}>
        {ctx.t("context.usage")} <button onClick={() => void refetch()}>{ctx.t("context.refresh")}</button>
      </div>
      {(() => {
        const value = usage()
        if (value === undefined) return <div>…</div>
        if (typeof value === "string") return <div>error: {value}</div>
        return (
          <>
            <div>estimated total: {value.estimatedTotal}</div>
            <div>
              window: {value.window.measured} / {value.window.limit}
            </div>
            <div>compactions: {value.compactionCount}</div>
            <div>steps: {value.steps.length}</div>
            {value.buckets.map((bucket) => (
              <div>
                {bucket.id}: {bucket.tokens} ({bucket.count})
              </div>
            ))}
          </>
        )
      })()}

      <div>
        <button onClick={() => void record()}>{ctx.t("context.record")}</button> {recorded()}
      </div>
    </div>
  )
}
