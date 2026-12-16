import { createMemo, createSignal } from "solid-js"
import type { SessionContextUsageInfo, SessionMessageInfo } from "@opencode/client"
import { createLatest, type Context, type MountedSession } from "@opencode/plugin/gui"
import { sessionStats, type SessionStats } from "../core/stats"

/** What {@link createSessionUsage} gives: accessors and a refresh action; read them where you use them. */
export interface SessionUsage {
  /** Figures computed from the session's messages; empty while disabled or not synced yet. */
  readonly stats: () => SessionStats
  /** The session's stored messages (empty while disabled or not synced yet). Never render their content. */
  readonly messages: () => ReadonlyArray<SessionMessageInfo>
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

  // `createLatest` follows the identity of its source's value. These memos keep one object per key, so each fetch
  // receives the session it was started for instead of reading the current one.
  const syncTarget = createMemo(
    () => {
      const current = active()
      return current && { key: current.key, id: current.id, data: current.server.data }
    },
    undefined,
    { equals: (a, b) => a?.key === b?.key },
  )
  // `sync` loads only the latest window of messages, the part a transcript shows first. Stats count every step of the
  // session, so the older pages are loaded too; the app keeps them in the same store it would fill on scroll.
  const sync = createLatest(syncTarget, async (target, signal) => {
    const messages = target.data.session.message
    await messages.sync(target.id)
    if (messages.more(target.id)) await messages.loadMore(target.id, { all: true, signal })
  })

  const messages = () => {
    const current = active()
    return current ? current.server.data.session.message.list(current.id) : []
  }
  const stats = createMemo(() => (active() ? sessionStats(messages()) : EMPTY))

  const [refreshes, setRefreshes] = createSignal(0)
  const usageTarget = createMemo(
    () => {
      const current = active()
      return current && { id: current.id, tag: `${current.key}|${stats().steps}|${stats().compactions}|${refreshes()}` }
    },
    undefined,
    { equals: (a, b) => a?.tag === b?.tag },
  )
  // The panel and the header indicator each call this for the same session, so a session shown with its panel open
  // is fetched twice. Accepted: both requests are small, and sharing state across components would need a cache with
  // its own lifetime rules.
  const latest = createLatest(usageTarget, async (target, signal) => ({
    id: target.id,
    info: await ctx.client.experimental.session.contextUsage({ sessionID: target.id }, { signal }),
  }))

  return {
    stats,
    messages,
    // `latest` outlives a session switch; ignore it when it belongs to another session.
    usage: () => (latest.latest?.id === session()?.id ? latest.latest?.info : undefined),
    loading: () => latest.loading,
    error: () => latest.error,
    syncError: () => sync.error,
    refresh: () => setRefreshes((n) => n + 1),
  }
}
