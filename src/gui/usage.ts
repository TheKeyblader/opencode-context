import { createMemo, createSignal } from "solid-js"
import type { SessionContextUsageInfo } from "@opencode/client"
import { createLatest, type Context, type MountedSession } from "@opencode/plugin/gui"
import { sessionStats, type SessionStats } from "../core/stats"

/** What {@link createSessionUsage} gives: accessors and a refresh action; read them where you use them. */
export interface SessionUsage {
  /** Figures computed from the session's messages; empty while disabled or not synced yet. */
  readonly stats: () => SessionStats
  /** Context usage of the session, or undefined before the first result and for a result of another session. */
  readonly usage: () => SessionContextUsageInfo | undefined
  /** A usage request is in flight. */
  readonly loading: () => boolean
  /** Failure of the current usage request, if any. */
  readonly error: () => unknown
  /** Failure of the message sync, if any. */
  readonly syncError: () => unknown
  /** Fetches the usage again. */
  readonly refresh: () => void
}

const EMPTY = sessionStats([])

/**
 * Message sync, stats and context usage of one session, shared by the panel and the header indicator.
 *
 * Everything is read where it is used because the host may route another session to the same view. While `enabled()`
 * is false nothing is synced or fetched. Usage is refetched when the session, its step count, its compaction count or
 * the refresh counter changes, not on every streamed token. No item text is ever requested: `topItems` is left out (the
 * server rejects 0) and `includeText` is never set.
 */
export function createSessionUsage(
  ctx: Context,
  session: () => MountedSession | undefined,
  enabled: () => boolean,
): SessionUsage {
  // `undefined` as a key source makes `createLatest` idle, so a disabled usage does not touch the server.
  const active = () => (enabled() ? session() : undefined)

  // Messages may not be synced for this session yet; `list` stays empty until `sync` resolves.
  const sync = createLatest(
    () => active()?.key,
    () => {
      const current = active()!
      return current.server.data.session.message.sync(current.id)
    },
  )

  const stats = createMemo(() => {
    const current = active()
    return current ? sessionStats(current.server.data.session.message.list(current.id)) : EMPTY
  })

  const [refreshes, setRefreshes] = createSignal(0)
  const latest = createLatest(
    () => {
      const current = active()
      return current && `${current.key}|${stats().steps}|${stats().compactions}|${refreshes()}`
    },
    async (_key, signal) => {
      const id = active()!.id
      return { id, info: await ctx.client.experimental.session.contextUsage({ sessionID: id }, { signal }) }
    },
  )

  return {
    stats,
    // `latest` outlives a session switch; ignore it when it belongs to another session.
    usage: () => (latest.latest?.id === session()?.id ? latest.latest?.info : undefined),
    loading: () => latest.loading,
    error: () => latest.error,
    syncError: () => sync.error,
    refresh: () => setRefreshes((n) => n + 1),
  }
}
