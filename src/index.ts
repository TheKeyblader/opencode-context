import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { Plugin } from "@opencode/plugin"
import { describeShape, isShape } from "./core/shape"
import { summarizeRequest, type RequestLike } from "./core/summary"
import { ContextInsights } from "./rpc"
import pkg from "../package.json" with { type: "json" }

const VERSION = pkg.version

/** Default probe directory: `.probe` at the package root (this file lives in `src/`). */
const DEFAULT_PROBE_DIR = fileURLToPath(new URL("../.probe", import.meta.url))

/**
 * Server part of the plugin. Phase 0: registers the RPC and, when the `probe` option is true, records the shape (never
 * the content) of what the `context` and `compaction` hooks receive under `probeDir`.
 *
 * Options: `probe` (boolean, default false), `probeDir` (string, default `<package root>/.probe`).
 */
export default Plugin.define({
  id: "context-insights",
  async setup(ctx) {
    const probe = ctx.options.probe === true
    const probeDir = typeof ctx.options.probeDir === "string" ? ctx.options.probeDir : DEFAULT_PROBE_DIR
    let captured = 0
    // Both grow for the life of the server: acceptable, probing is diagnostic and off by default.
    const counters = new Map<string, number>()
    const seenSessions = new Set<string>()
    let warned = false

    // Writes never block or break a model request: callers do not await, and a failure is logged once, leaving the
    // request untouched on purpose.
    const write = (file: string, data: unknown): void => {
      void mkdir(probeDir, { recursive: true })
        .then(() => writeFile(join(probeDir, file), JSON.stringify(data, null, 2)))
        .then(() => {
          captured++
        })
        .catch((error: unknown) => {
          if (warned) return
          warned = true
          console.error("[context-insights] probe write failed (request left untouched)", error)
        })
    }

    const record = (prefix: string, event: RequestLike): void => {
      const sessionID = event.sessionID
      const n = (counters.get(`${prefix}${sessionID}`) ?? 0) + 1
      counters.set(`${prefix}${sessionID}`, n)
      write(`${prefix}-${safe(sessionID)}-${n}.json`, summarizeRequest(event))
      if (seenSessions.has(sessionID)) return
      seenSessions.add(sessionID)
      void ctx.session
        .get({ sessionID })
        .then((info) => write(`session-${safe(sessionID)}.json`, { shape: describeShape(info) }))
        .catch((error: unknown) => {
          if (warned) return
          warned = true
          console.error("[context-insights] session probe failed (request left untouched)", error)
        })
    }

    const registrations: Array<{ dispose: () => Promise<void> }> = []

    registrations.push(
      await ctx.rpc.register(ContextInsights, {
        status: async () => ({ version: VERSION, probe, captured }),
        recordProbe: async (input, context) => {
          if (!probe) return { written: false }
          const { name, shape } = input as { name: string; shape: object }
          // The server does not trust the caller to have stripped content: anything that `describeShape` could not
          // have produced is refused rather than written.
          if (!isShape(shape)) return context.error("invalid_shape", "The probe value is not a content-free shape", {})
          write(`gui-${safe(name)}-${Date.now()}.json`, shape)
          return { written: true }
        },
      }),
    )

    if (probe) {
      registrations.push(
        await ctx.session.hook("context", (event) => record("context", event as unknown as RequestLike)),
        await ctx.session.hook("compaction", (event) => record("compaction", event as unknown as RequestLike)),
      )
    }

    return async () => {
      for (const registration of registrations) await registration.dispose()
    }
  },
})

/** Keeps file names to `[a-z0-9-]`; ids are lower-cased first, other characters become `-`. */
function safe(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 80)
}
