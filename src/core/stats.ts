import type { SessionMessageInfo, TokenUsageInfo } from "@opencode/client"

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
  /** Assistant messages that report `tokens` (agent-loop requests). Compaction requests are not steps. */
  steps: number
  /** User messages; synthetic and system messages are not turns. */
  turns: number
  /** Usage of assistant messages and of completed compactions (both are requests the user pays for). */
  tokens: TokenTotals
  /**
   * Sum of `cost` in USD over assistant messages and completed compactions. Excludes sub-agent sessions, unlike the
   * GUI's `data.session.cost`.
   */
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

  const addUsage = (usage: TokenUsageInfo) => {
    tokens.input += usage.input
    tokens.output += usage.output
    tokens.reasoning += usage.reasoning
    tokens.cacheRead += usage.cache.read
    tokens.cacheWrite += usage.cache.write
  }

  for (const message of messages) {
    switch (message.type) {
      case "user":
        turns++
        break
      case "assistant":
        // The types make `cost` and `tokens` independent optionals, so a message may carry one without the other.
        cost += message.cost ?? 0
        if (message.tokens) {
          steps++
          addUsage(message.tokens)
        }
        break
      case "compaction":
        if (message.status === "completed") {
          compactions++
          cost += message.cost ?? 0
          if (message.tokens) addUsage(message.tokens)
        }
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
