import type { SessionMessageInfo } from "@opencode/client"

/** Token totals by kind. */
export interface TokenTotals {
  input: number
  output: number
  reasoning: number
  cacheRead: number
  cacheWrite: number
}

/** Aggregate figures of one session. */
export interface SessionStats {
  /** Assistant messages that report `tokens` (one per model request). */
  steps: number
  /** User messages; synthetic and system messages are not turns. */
  turns: number
  tokens: TokenTotals
  /** Sum of assistant `cost` in USD. Excludes sub-agent sessions, unlike the GUI's `data.session.cost`. */
  cost: number
  /** cacheRead / (input + cacheRead + cacheWrite); `undefined` when that denominator is 0. */
  cacheHitRatio: number | undefined
  /** Completed compactions (running and failed ones are not counted). */
  compactions: number
  /** Model switches recorded in the session. */
  modelChanges: number
}

/**
 * Computes {@link SessionStats} from the messages the GUI stores for a session.
 *
 * Only this session's own messages are read, so `cost` leaves out the sub-agent sessions it spawned. Message types
 * that carry no figure (idle, skill, shell, ...) are ignored.
 */
export function sessionStats(messages: ReadonlyArray<SessionMessageInfo>): SessionStats {
  const tokens: TokenTotals = { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 }
  let steps = 0
  let turns = 0
  let cost = 0
  let compactions = 0
  let modelChanges = 0

  for (const message of messages) {
    switch (message.type) {
      case "user":
        turns++
        break
      case "assistant":
        cost += message.cost ?? 0
        if (message.tokens) {
          steps++
          tokens.input += message.tokens.input
          tokens.output += message.tokens.output
          tokens.reasoning += message.tokens.reasoning
          tokens.cacheRead += message.tokens.cache.read
          tokens.cacheWrite += message.tokens.cache.write
        }
        break
      case "compaction":
        if (message.status === "completed") compactions++
        break
      case "model-switched":
        modelChanges++
        break
    }
  }

  const prompt = tokens.input + tokens.cacheRead + tokens.cacheWrite
  return {
    steps,
    turns,
    tokens,
    cost,
    cacheHitRatio: prompt === 0 ? undefined : tokens.cacheRead / prompt,
    compactions,
    modelChanges,
  }
}
