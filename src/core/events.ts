import type { SessionMessageInfo, TokenUsageInfo } from "@opencode/client"
import { timeline } from "./timeline"

/** Fields every event has. */
interface EventBase {
  messageID: string
  /** Creation time of the message, in epoch milliseconds. */
  time: number
  /** Step number of the next real request after the event; undefined while none follows yet. */
  beforeStep: number | undefined
  /** The `delta` of that next step (prompt change from the step before it); undefined when `beforeStep` is. */
  delta: number | undefined
}

/**
 * A stored message that changes the context without being a normal turn.
 *
 * Privacy: only kinds, statuses, sizes and configuration identifiers (model, agent and skill ids) are kept. Texts,
 * descriptions, summaries, commands, outputs, error messages and paths are never copied here.
 */
export type ContextEvent = EventBase &
  (
    | {
        kind: "compaction"
        reason: "auto" | "manual"
        status: "running" | "completed" | "failed"
        /** All tokens the compaction request used, when it reports them. */
        tokens: number | undefined
      }
    | { kind: "model"; model: string; previous: string | undefined }
    | { kind: "agent"; agent: string; previous: string | undefined }
    | { kind: "location" }
    /** A system notice or synthetic message; `chars` is the size of the text it adds. */
    | { kind: "injected"; source: "system" | "synthetic"; chars: number }
    | { kind: "skill"; skill: string; name: string; chars: number }
    | {
        kind: "shell"
        status: "running" | "exited" | "timeout" | "killed"
        exit: number | string | undefined
        /** Run time in milliseconds, once finished. */
        durationMs: number | undefined
      }
  )

const totalTokens = (tokens: TokenUsageInfo | undefined) =>
  tokens && tokens.input + tokens.output + tokens.reasoning + tokens.cache.read + tokens.cache.write

/**
 * Lists the events of a session, newest first, each with the step it precedes and that step's `delta`.
 *
 * Steps come from {@link timeline}, so requests without a prompt are skipped here as there.
 */
export function contextEvents(messages: ReadonlyArray<SessionMessageInfo>): ContextEvent[] {
  const points = timeline(messages).points
  const pointByMessage = new Map(points.map((point) => [point.messageID, point]))
  const events: ContextEvent[] = []
  let pending: ContextEvent[] = []

  for (const message of messages) {
    const point = pointByMessage.get(message.id)
    if (point) {
      for (const event of pending) {
        event.beforeStep = point.step
        event.delta = point.delta
      }
      pending = []
      continue
    }
    const base = { messageID: message.id, time: message.time.created, beforeStep: undefined, delta: undefined }
    let event: ContextEvent | undefined
    switch (message.type) {
      case "compaction":
        event = {
          ...base,
          kind: "compaction",
          reason: message.reason,
          status: message.status,
          tokens: message.status === "running" ? undefined : totalTokens(message.tokens),
        }
        break
      case "model-switched":
        event = {
          ...base,
          kind: "model",
          model: `${message.model.providerID}/${message.model.id}`,
          previous: message.previous && `${message.previous.providerID}/${message.previous.id}`,
        }
        break
      case "agent-switched":
        event = { ...base, kind: "agent", agent: message.agent, previous: message.previous }
        break
      case "location-switched":
        event = { ...base, kind: "location" }
        break
      case "system":
      case "synthetic":
        event = { ...base, kind: "injected", source: message.type, chars: message.text.length }
        break
      case "skill":
        event = { ...base, kind: "skill", skill: message.skill, name: message.name, chars: message.text.length }
        break
      case "shell":
        event = {
          ...base,
          kind: "shell",
          status: message.status,
          exit: message.exit,
          durationMs: message.time.completed === undefined ? undefined : message.time.completed - message.time.created,
        }
        break
    }
    if (event) {
      events.push(event)
      pending.push(event)
    }
  }
  return events.reverse()
}
