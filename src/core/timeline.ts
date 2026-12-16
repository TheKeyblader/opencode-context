import type { SessionMessageInfo } from "@opencode/client"

/** One request of the agent loop. */
export interface TimelinePoint {
  /** 1-based position among the session's steps. */
  step: number
  /** User messages seen so far: 0 before the first one. */
  turn: number
  messageID: string
  /** Creation time of the assistant message, in epoch milliseconds. */
  time: number
  /** Prompt size of the request: input + cache read + cache write. */
  prompt: number
  output: number
  /**
   * `prompt` minus the previous point's prompt (negative after a compaction); 0 for the first point, which has no
   * previous request.
   */
  delta: number
}

/** An event that changes the context between two steps. */
export interface TimelineMarker {
  kind: "compaction" | "model"
  /** Step number of the next point after the event; undefined while no step follows yet. */
  beforeStep: number | undefined
  /** Creation time of the message, in epoch milliseconds. */
  time: number
}

/** Points and markers of a session, in message order. */
export interface Timeline {
  points: TimelinePoint[]
  markers: TimelineMarker[]
}

/**
 * Builds the timeline of a session from its stored messages.
 *
 * A point is an assistant message that reports `tokens` with a prompt above 0; the others are skipped and do not take a
 * step number.
 * Completed compactions and model switches become markers attached to the step that follows them; running and failed
 * compactions are ignored.
 */
export function timeline(messages: ReadonlyArray<SessionMessageInfo>): Timeline {
  const points: TimelinePoint[] = []
  const markers: TimelineMarker[] = []
  let pending: TimelineMarker[] = []
  let turn = 0
  let previous: number | undefined

  for (const message of messages) {
    if (message.type === "user") {
      turn++
    } else if (message.type === "compaction" && message.status === "completed") {
      pending.push({ kind: "compaction", beforeStep: undefined, time: message.time.created })
      markers.push(pending[pending.length - 1]!)
    } else if (message.type === "model-switched") {
      pending.push({ kind: "model", beforeStep: undefined, time: message.time.created })
      markers.push(pending[pending.length - 1]!)
    } else if (message.type === "assistant" && message.tokens) {
      const prompt = message.tokens.input + message.tokens.cache.read + message.tokens.cache.write
      // No prompt token: no real request was sent. Skipping it keeps it from faking a drop to zero; markers wait.
      if (prompt === 0) continue
      const step = points.length + 1
      points.push({
        step,
        turn,
        messageID: message.id,
        time: message.time.created,
        prompt,
        output: message.tokens.output,
        delta: previous === undefined ? 0 : prompt - previous,
      })
      previous = prompt
      for (const marker of pending) marker.beforeStep = step
      pending = []
    }
  }
  return { points, markers }
}

/** The last point of each turn (turn 0 included), with `delta` recomputed between kept points; 0 for the first. */
export function byTurn(points: ReadonlyArray<TimelinePoint>): TimelinePoint[] {
  const kept: TimelinePoint[] = []
  points.forEach((point, i) => {
    if (points[i + 1]?.turn === point.turn) return
    kept.push({ ...point, delta: point.prompt - (kept[kept.length - 1]?.prompt ?? point.prompt) })
  })
  return kept
}
