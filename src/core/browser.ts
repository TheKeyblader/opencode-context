import type {
  SessionContextUsageItemRef,
  SessionContextUsageRawPart,
  SessionMessageInfo,
  ToolContent,
} from "@opencode/client"
import { CATEGORY_IDS, categoryInfo, categoryOf, type CategoryGroup, type CategoryID } from "./categories"

/** The parts of one category, for the Context Browser. */
export interface BrowseGroup {
  id: CategoryID
  /** i18n key, e.g. `bucket.files`. */
  label: string
  group: CategoryGroup
  tokens: number
  /** Parts of the category, largest first. */
  items: SessionContextUsageRawPart[]
}

/** Groups raw prompt parts by category, in the display order of `categories.ts`; empty categories are left out. */
export function browseGroups(parts: ReadonlyArray<SessionContextUsageRawPart>): BrowseGroup[] {
  const byId = new Map<CategoryID, SessionContextUsageRawPart[]>()
  for (const part of parts) {
    const id = categoryOf(part.category)
    byId.set(id, [...(byId.get(id) ?? []), part])
  }
  return CATEGORY_IDS.flatMap((id) => {
    const items = byId.get(id)
    if (!items) return []
    items.sort((a, b) => b.tokens - a.tokens)
    return [{ id, ...categoryInfo(id), tokens: items.reduce((sum, p) => sum + p.tokens, 0), items }]
  })
}

/**
 * Identity of a part across refreshes. `index` and `offsetTokens` shift as the prompt grows, so the key is built from
 * what the part is: its slot and reference. Parts without a reference (system and tools slices) fall back to their
 * title.
 */
export function partKey(part: SessionContextUsageRawPart): string {
  const ref = part.ref
  const id = ref
    ? [ref.kind, ref.messageID, ref.partID, ref.index, ref.source, ref.name, ref.toolName]
    : ["title", part.role, part.title]
  return [part.slot, ...id.map((field) => field ?? "")].join("|")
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
  const before = new Map(previous.map((part) => [partKey(part), part.tokens]))
  const changes = new Map<string, PartChange>()
  for (const part of next) {
    const key = partKey(part)
    const old = before.get(key)
    if (old === undefined) changes.set(key, "new")
    else if (part.tokens > old) changes.set(key, { grew: part.tokens - old })
  }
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
