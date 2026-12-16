import type {
  SessionMessageAssistant,
  SessionMessageCompactionCompleted,
  SessionMessageInfo,
  SessionMessageModelSelected,
  SessionMessageUser,
  TokenUsageInfo,
} from "@opencode/client"
import { describe, expect, it } from "vitest"
import { byTurn, timeline } from "../src/core/timeline"

const model = { providerID: "anthropic", id: "claude" }
const usage = (input: number, read: number, write: number, output = 0) =>
  ({ input, output, reasoning: 0, cache: { read, write } }) satisfies TokenUsageInfo

// Typed builders: renaming a field the code reads in the generated types breaks these at compile time.
const user = (id: string) => ({ id, time: { created: 1 }, type: "user", text: "hi" }) satisfies SessionMessageUser
const assistant = (id: string, tokens?: TokenUsageInfo, created = 1) =>
  ({
    id,
    time: { created },
    type: "assistant",
    agent: "build",
    model,
    content: [],
    ...(tokens && { tokens }),
  }) satisfies SessionMessageAssistant
const compaction = (id: string, created = 1): SessionMessageCompactionCompleted => ({
  id,
  time: { created },
  type: "compaction",
  status: "completed",
  reason: "auto",
  summary: "s",
})
const modelSwitched = (id: string, created = 1) =>
  ({ id, time: { created }, type: "model-switched", model }) satisfies SessionMessageModelSelected
const runningCompaction = (id: string) =>
  ({ id, time: { created: 1 }, type: "compaction", status: "running", reason: "auto" }) as unknown as SessionMessageInfo

describe("timeline", () => {
  it("is empty without messages", () => {
    expect(timeline([])).toEqual({ points: [], markers: [] })
    expect(byTurn([])).toEqual([])
  })

  it("sums input and cache into the prompt and computes deltas, negative after a compaction", () => {
    const { points } = timeline([
      user("u1"),
      assistant("a1", usage(100, 800, 100, 7), 10),
      assistant("a2", usage(10, 1000, 50)),
      compaction("c1"),
      assistant("a3", usage(20, 0, 300)),
    ])
    expect(points.map((p) => [p.step, p.prompt, p.delta])).toEqual([
      [1, 1000, 1000],
      [2, 1060, 60],
      [3, 320, -740],
    ])
    expect(points[0]).toMatchObject({ messageID: "a1", time: 10, output: 7 })
  })

  it("skips assistant messages without tokens and does not number them", () => {
    const { points } = timeline([assistant("a1", usage(1, 0, 0)), assistant("a2"), assistant("a3", usage(5, 0, 0))])
    expect(points.map((p) => [p.messageID, p.step, p.delta])).toEqual([
      ["a1", 1, 1],
      ["a3", 2, 4],
    ])
  })

  it("numbers turns by user messages seen so far", () => {
    const { points } = timeline([
      assistant("a0", usage(1, 0, 0)),
      user("u1"),
      assistant("a1", usage(2, 0, 0)),
      assistant("a2", usage(3, 0, 0)),
      user("u2"),
      assistant("a3", usage(4, 0, 0)),
    ])
    expect(points.map((p) => p.turn)).toEqual([0, 1, 1, 2])
  })

  it("attaches markers to the following step, leaves them dangling at the end, and ignores unfinished compactions", () => {
    const { markers } = timeline([
      assistant("a1", usage(1, 0, 0)),
      compaction("c1", 20),
      modelSwitched("m1", 21),
      runningCompaction("c2"),
      assistant("a2", usage(1, 0, 0)),
      modelSwitched("m2", 30),
    ])
    expect(markers).toEqual([
      { kind: "compaction", beforeStep: 2, time: 20 },
      { kind: "model", beforeStep: 2, time: 21 },
      { kind: "model", beforeStep: undefined, time: 30 },
    ])
  })

  it("keeps the last point of each turn and recomputes deltas between them", () => {
    const { points } = timeline([
      user("u1"),
      assistant("a1", usage(100, 0, 0)),
      assistant("a2", usage(150, 0, 0)),
      user("u2"),
      assistant("a3", usage(120, 0, 0)),
      assistant("a4", usage(400, 0, 0)),
    ])
    const turns = byTurn(points)
    expect(turns.map((p) => [p.messageID, p.turn, p.prompt, p.delta])).toEqual([
      ["a2", 1, 150, 150],
      ["a4", 2, 400, 250],
    ])
  })
})
