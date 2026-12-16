import type { SessionContextUsageBucketID } from "@opencode/client"

/** Display group of a segment: what kind of content fills that part of the window. */
export type CategoryGroup = "setup" | "conversation" | "tools"

/** Id of a segment: an OpenCode bucket id, or `other` for ids this plugin does not know. */
export type CategoryID = SessionContextUsageBucketID | "other"

/** A segment of the context window, ready to draw. */
export interface Segment {
  id: CategoryID
  /** i18n key, e.g. `bucket.files`; the GUI translates it. */
  label: string
  group: CategoryGroup
  tokens: number
  /** Item count reported by the server, summed when several buckets merge into `other`. */
  count: number
}

interface CategoryInfo {
  label: string
  group: CategoryGroup
}

/** Known buckets in display order. `satisfies` makes a bucket id missing here a type error. */
const KNOWN = {
  baseline: { label: "bucket.baseline", group: "setup" },
  agents_global: { label: "bucket.agents_global", group: "setup" },
  agents_local: { label: "bucket.agents_local", group: "setup" },
  mcp: { label: "bucket.mcp", group: "setup" },
  cm_catalog: { label: "bucket.cm_catalog", group: "setup" },
  skills: { label: "bucket.skills", group: "setup" },
  chat: { label: "bucket.chat", group: "conversation" },
  reasoning: { label: "bucket.reasoning", group: "conversation" },
  notices: { label: "bucket.notices", group: "conversation" },
  compaction: { label: "bucket.compaction", group: "conversation" },
  files: { label: "bucket.files", group: "tools" },
  shell: { label: "bucket.shell", group: "tools" },
  codemode: { label: "bucket.codemode", group: "tools" },
  agents: { label: "bucket.agents", group: "tools" },
  media: { label: "bucket.media", group: "tools" },
} as const satisfies Record<SessionContextUsageBucketID, CategoryInfo>

const OTHER: CategoryInfo = { label: "bucket.other", group: "tools" }

const ORDER = Object.keys(KNOWN) as SessionContextUsageBucketID[]

/** Every category id in display order, `other` last. */
export const CATEGORY_IDS: ReadonlyArray<CategoryID> = [...ORDER, "other"]

/** The category of a server bucket id: itself when this plugin knows it, else `other`. */
export function categoryOf(id: string): CategoryID {
  return Object.hasOwn(KNOWN, id) ? (id as SessionContextUsageBucketID) : "other"
}

/** Display order of the groups. */
export const GROUPS: ReadonlyArray<CategoryGroup> = ["setup", "conversation", "tools"]

/** Total of one group. */
export interface GroupTotal {
  group: CategoryGroup
  tokens: number
  /** Fraction (0 to 1) of the total of all segments. */
  share: number
}

/**
 * Sums segments per group, in display order; groups without tokens are left out. Shares are fractions of the total of
 * all segments, so they add up to 1 (an empty input gives an empty result).
 */
export function groupTotals(items: ReadonlyArray<Segment>): GroupTotal[] {
  const total = items.reduce((sum, item) => sum + item.tokens, 0)
  const result: GroupTotal[] = []
  for (const group of GROUPS) {
    const tokens = items.filter((item) => item.group === group).reduce((sum, item) => sum + item.tokens, 0)
    if (tokens > 0) result.push({ group, tokens, share: tokens / total })
  }
  return result
}

/** Label (i18n key) and group of a known bucket id, or of `other`. */
export function categoryInfo(id: CategoryID): Readonly<CategoryInfo> {
  return id === "other" ? OTHER : KNOWN[id]
}

/**
 * Turns server buckets into display segments.
 *
 * Segments come in a stable display order (setup, conversation, tools; `other` last). Ids this plugin does not know are
 * merged into one `other` segment so a bucket added by a newer OpenCode still counts. Zero-token buckets are dropped.
 * The sum of segment tokens always equals the sum of input tokens.
 */
export function segments(buckets: ReadonlyArray<{ id: string; tokens: number; count: number }>): Segment[] {
  const byId = new Map<CategoryID, { tokens: number; count: number }>()
  for (const bucket of buckets) {
    const id = categoryOf(bucket.id)
    const acc = byId.get(id) ?? { tokens: 0, count: 0 }
    acc.tokens += bucket.tokens
    acc.count += bucket.count
    byId.set(id, acc)
  }
  const ids: CategoryID[] = [...ORDER, "other"]
  const result: Segment[] = []
  for (const id of ids) {
    const acc = byId.get(id)
    if (!acc || acc.tokens === 0) continue
    result.push({ id, ...categoryInfo(id), ...acc })
  }
  return result
}
