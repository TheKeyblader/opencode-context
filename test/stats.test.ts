import type {
  SessionMessageAssistant,
  SessionMessageCompactionCompleted,
  SessionMessageInfo,
  SessionMessageModelSelected,
  SessionMessageUser,
  TokenUsageInfo,
} from "@opencode/client"
import { describe, expect, it } from "vitest"
import { sessionStats } from "../src/core/stats"

const time = { created: 1 }
const model = { providerID: "anthropic", id: "claude" }
const usage = (input: number, output: number, reasoning: number, read: number, write: number) =>
  ({ input, output, reasoning, cache: { read, write } }) satisfies TokenUsageInfo

// Typed builders: renaming a field the code reads in the generated types breaks these at compile time.
const user = (id: string) => ({ id, time, type: "user", text: "hi" }) satisfies SessionMessageUser
const assistant = (id: string, fields: Pick<SessionMessageAssistant, "cost" | "tokens"> = {}) =>
  ({ id, time, type: "assistant", agent: "build", model, content: [], ...fields }) satisfies SessionMessageAssistant
const compaction = (
  id: string,
  fields: Pick<SessionMessageCompactionCompleted, "cost" | "tokens"> = {},
): SessionMessageCompactionCompleted => ({
  id,
  time,
  type: "compaction",
  status: "completed",
  reason: "auto",
  summary: "s",
  ...fields,
})
const modelSwitched = (id: string) =>
  ({ id, time, type: "model-switched", model }) satisfies SessionMessageModelSelected

// Minimal casts, only for messages whose other fields the code does not read.
const idle = (id: string) => ({ id, time, type: "idle" }) as unknown as SessionMessageInfo
const synthetic = (id: string): SessionMessageInfo => ({ id, time, type: "synthetic", text: "x" })
const system = (id: string): SessionMessageInfo => ({ id, time, type: "system", text: "x" })
const runningCompaction = (id: string) =>
  ({ id, time, type: "compaction", status: "running", reason: "auto" }) as unknown as SessionMessageInfo

describe("sessionStats", () => {
  it("counts and sums a realistic session", () => {
    const stats = sessionStats([
      user("m1"),
      assistant("m2", { cost: 0.5, tokens: usage(100, 20, 5, 800, 100) }),
      assistant("m3", { cost: 0.25 }),
      synthetic("m4"),
      system("m5"),
      idle("m6"),
      compaction("m7"),
      runningCompaction("m8"),
      modelSwitched("m9"),
      user("m10"),
      assistant("m11", { tokens: usage(10, 2, 0, 0, 0) }),
    ])
    expect(stats.steps).toBe(2)
    expect(stats.turns).toBe(2)
    expect(stats.tokens).toEqual({ input: 110, output: 22, reasoning: 5, cacheRead: 800, cacheWrite: 100 })
    expect(stats.cost).toBeCloseTo(0.75)
    expect(stats.cacheHitRatio).toBeCloseTo(800 / 1010)
    expect(stats.compactions).toBe(1)
    expect(stats.modelChanges).toBe(1)
  })

  it("adds the cost and usage of completed compactions without counting them as steps", () => {
    const stats = sessionStats([
      assistant("m1", { cost: 1, tokens: usage(100, 10, 0, 0, 0) }),
      compaction("m2", { cost: 0.5, tokens: usage(50, 5, 1, 20, 3) }),
      runningCompaction("m3"),
    ])
    expect(stats.steps).toBe(1)
    expect(stats.compactions).toBe(1)
    expect(stats.cost).toBeCloseTo(1.5)
    expect(stats.tokens).toEqual({ input: 150, output: 15, reasoning: 1, cacheRead: 20, cacheWrite: 3 })
  })

  it("leaves the cache hit ratio undefined when there is no prompt token", () => {
    expect(sessionStats([user("m1")]).cacheHitRatio).toBeUndefined()
    expect(sessionStats([]).cacheHitRatio).toBeUndefined()
  })

  it("reports a ratio of 0 when prompt tokens exist but nothing was read from cache", () => {
    expect(sessionStats([assistant("m1", { tokens: usage(50, 1, 0, 0, 0) })]).cacheHitRatio).toBe(0)
  })
})
