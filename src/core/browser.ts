import type {
  SessionContextUsageItemRef,
  SessionContextUsageRawPart,
  SessionMessageInfo,
  ToolContent,
} from "@opencode/client"
import { CATEGORY_IDS, categoryInfo, categoryOf, type CategoryGroup, type CategoryID } from "./categories"

/** A part with its stable key. */
export interface BrowseItem {
  /** {@link partKeys} identity, stable across refreshes. */
  key: string
  part: SessionContextUsageRawPart
}

/** The parts of one category, for the Context Browser. */
export interface BrowseGroup {
  id: CategoryID
  /** i18n key, e.g. `bucket.files`. */
  label: string
  group: CategoryGroup
  tokens: number
  /** Parts of the category, largest first. */
  items: BrowseItem[]
}

/** Groups raw prompt parts by category, in the display order of `categories.ts`; empty categories are left out. */
export function browseGroups(parts: ReadonlyArray<SessionContextUsageRawPart>): BrowseGroup[] {
  const keys = partKeys(parts)
  const byId = new Map<CategoryID, BrowseItem[]>()
  parts.forEach((part, i) => {
    const id = categoryOf(part.category)
    const items = byId.get(id) ?? []
    items.push({ key: keys[i]!, part })
    byId.set(id, items)
  })
  return CATEGORY_IDS.flatMap((id) => {
    const items = byId.get(id)
    if (!items) return []
    items.sort((a, b) => b.part.tokens - a.part.tokens)
    return [{ id, ...categoryInfo(id), tokens: items.reduce((sum, item) => sum + item.part.tokens, 0), items }]
  })
}

/**
 * Identity of a part across refreshes. `index` and `offsetTokens` shift as the prompt grows, so the key is built from
 * what the part is: its slot, role and reference. The role is always part of it because a tool call (`assistant`) and
 * its result (`tool`) share the same message and part ids. Parts without a reference (system and tools slices) use
 * their title and `occurrence`, the number of earlier parts of the same role and title, so same-titled slices stay
 * distinct. Use {@link partKeys} to compute occurrences for a whole fetch.
 */
export function partKey(part: SessionContextUsageRawPart, occurrence = 0): string {
  const ref = part.ref
  const id = ref
    ? [ref.kind, ref.messageID, ref.partID, ref.index, ref.source, ref.name, ref.toolName]
    : ["title", part.title, occurrence]
  return [part.slot, part.role, ...id.map((field) => field ?? "")].join("|")
}

/** Keys of all parts of one fetch, in order, with occurrence numbers for parts without a reference. */
export function partKeys(parts: ReadonlyArray<SessionContextUsageRawPart>): string[] {
  const seen = new Map<string, number>()
  return parts.map((part) => {
    if (part.ref) return partKey(part)
    const base = partKey(part)
    const occurrence = seen.get(base) ?? 0
    seen.set(base, occurrence + 1)
    return partKey(part, occurrence)
  })
}

/** How a part changed since the previous fetch. */
export type PartChange = "new" | { grew: number }

/**
 * Compares two fetches: `new` for a key absent before, `{ grew }` (token delta) for a part that got larger. Parts that
 * are unchanged or smaller are not in the map. Undefined without a previous fetch, so nothing is flagged as new.
 */
export function diffParts(
  previous: ReadonlyArray<SessionContextUsageRawPart> | undefined,
  next: ReadonlyArray<SessionContextUsageRawPart>,
): Map<string, PartChange> | undefined {
  if (!previous) return undefined
  const before = new Map(partKeys(previous).map((key, i) => [key, previous[i]!.tokens]))
  const keys = partKeys(next)
  const changes = new Map<string, PartChange>()
  next.forEach((part, i) => {
    const old = before.get(keys[i]!)
    if (old === undefined) changes.set(keys[i]!, "new")
    else if (part.tokens > old) changes.set(keys[i]!, { grew: part.tokens - old })
  })
  return changes
}

/** Content of a message part, ready to show. */
export interface ResolvedPart {
  kind: "text" | "reasoning" | "tool" | "user"
  text?: string
  /** Tool input as pretty-printed JSON. */
  input?: string
  /** Tool output: its text contents, and a line per file. */
  output?: string
}

const toolOutput = (content: ReadonlyArray<ToolContent> | undefined) =>
  content?.map((c) => (c.type === "text" ? c.text : `[${c.name ?? c.uri} · ${c.mime}]`)).join("\n")

/**
 * Finds the content a reference designates in a stored message.
 *
 * - user messages (and synthetic or system ones): their text;
 * - assistant messages: the tool part whose `id` is `ref.partID`; otherwise the content entry at `ref.index` (the
 *   assumption: `index` is the position in `content`, which only text and reasoning parts need since they have no id).
 *
 * Undefined when nothing matches, for example before the message is synced.
 */
export function resolveMessagePart(
  message: SessionMessageInfo | undefined,
  ref: SessionContextUsageItemRef,
): ResolvedPart | undefined {
  if (!message) return undefined
  // A user (or synthetic, or system) message has a single text, so any reference to it resolves to that text.
  if (message.type === "user") return { kind: "user", text: message.text }
  if (message.type === "synthetic" || message.type === "system") return { kind: "text", text: message.text }
  if (message.type !== "assistant") return undefined
  const part =
    (ref.partID === undefined ? undefined : message.content.find((c) => c.type === "tool" && c.id === ref.partID)) ??
    (ref.index === undefined ? undefined : message.content[ref.index])
  if (!part) return undefined
  if (part.type !== "tool") return { kind: part.type, text: part.text }
  const state = part.state
  const output =
    state.status === "completed"
      ? toolOutput(state.content)
      : state.status === "error"
        ? [state.error.message, toolOutput(state.content)].filter(Boolean).join("\n")
        : undefined
  return { kind: "tool", input: JSON.stringify(state.input, null, 2), output }
}

/** Cuts `text` to `max` characters; `omitted` is how many were dropped (0 when it fits). */
export function clip(text: string, max: number): { text: string; omitted: number } {
  return text.length <= max ? { text, omitted: 0 } : { text: text.slice(0, max), omitted: text.length - max }
}
