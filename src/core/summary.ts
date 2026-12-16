import { describeShape, type Shape } from "./shape"

/** The fields of a `context` or `compaction` hook event that the probe summary reads. */
export interface RequestLike {
  readonly sessionID: string
  readonly agent: string
  readonly model: { readonly providerID?: string; readonly id?: string; readonly variant?: string }
  readonly system: ReadonlyArray<{ readonly metadata?: Record<string, unknown> }>
  readonly messages: ReadonlyArray<{ readonly role?: string; readonly content?: unknown }>
  readonly tools: Record<string, unknown>
}

/** Compact, content-free summary of a model request, for the phase 0 probe. */
export interface RequestSummary {
  readonly sessionID: string
  readonly agent: string
  readonly model: { readonly providerID?: string; readonly id?: string; readonly variant?: string }
  readonly systemParts: number
  /** Instruction keys starting with `core/` (built-in sources); other keys can be file paths and are only counted. */
  readonly instructionKeys: readonly string[]
  readonly otherInstructionKeys: number
  readonly toolNames: readonly string[]
  readonly messageCount: number
  readonly messages: ReadonlyArray<{ readonly role: string; readonly partTypes: readonly string[] }>
  readonly shape: Shape
}

/**
 * Summarises a request without any text: counts, instruction keys, tool names, per-message role and part types, plus
 * the full {@link describeShape} of the event.
 *
 * @param event - A `context` or `compaction` hook event. It is only read, never modified.
 * @returns A JSON-serialisable summary.
 */
export function summarizeRequest(event: RequestLike): RequestSummary {
  const instructionKeys: string[] = []
  let otherInstructionKeys = 0
  for (const part of event.system) {
    const instructions = (part.metadata?.experimental as { instructions?: unknown } | undefined)?.instructions
    if (!Array.isArray(instructions)) continue
    for (const item of instructions) {
      const key = (item as { key?: unknown } | null)?.key
      if (typeof key !== "string") continue
      if (key.startsWith("core/")) instructionKeys.push(key)
      else otherInstructionKeys++
    }
  }
  return {
    sessionID: event.sessionID,
    agent: event.agent,
    model: { providerID: event.model.providerID, id: event.model.id, variant: event.model.variant },
    systemParts: event.system.length,
    instructionKeys,
    otherInstructionKeys,
    toolNames: Object.keys(event.tools),
    messageCount: event.messages.length,
    messages: event.messages.map((message) => ({
      role: String(message.role),
      partTypes: Array.isArray(message.content)
        ? message.content.map((part: unknown) => String((part as { type?: unknown } | null)?.type))
        : [typeof message.content],
    })),
    shape: describeShape(event),
  }
}
