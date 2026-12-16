import type { SessionMessageInfo } from "@opencode/client"
import { describe, expect, it } from "vitest"
import { sessionStats } from "../src/core/stats"

const base = (id: string) => ({ id, time: { created: 1 } })
const model = { providerID: "anthropic", id: "claude" }
const usage = (input: number, output: number, reasoning: number, read: number, write: number) => ({
  input,
  output,
  reasoning,
  cache: { read, write },
})

// Fixtures only carry the fields the code reads; the cast is the minimal gap to the full generated types.
const msgs = (list: unknown[]) => list as SessionMessageInfo[]

describe("sessionStats", () => {
  it("counts and sums a realistic session", () => {
    const stats = sessionStats(
      msgs([
        { ...base("m1"), type: "user", text: "hi" },
        {
          ...base("m2"),
          type: "assistant",
          model,
          content: [{ type: "tool" }],
          cost: 0.5,
          tokens: usage(100, 20, 5, 800, 100),
        },
        { ...base("m3"), type: "assistant", model, content: [], cost: 0.25 },
        { ...base("m4"), type: "synthetic", text: "x" },
        { ...base("m5"), type: "system", text: "x" },
        { ...base("m6"), type: "idle" },
        { ...base("m7"), type: "compaction", status: "completed", reason: "auto", summary: "s" },
        { ...base("m8"), type: "compaction", status: "running", reason: "auto" },
        { ...base("m9"), type: "model-switched", model },
        { ...base("m10"), type: "user", text: "again" },
        { ...base("m11"), type: "assistant", model, content: [], tokens: usage(10, 2, 0, 0, 0) },
      ]),
    )
    expect(stats.steps).toBe(2)
    expect(stats.turns).toBe(2)
    expect(stats.tokens).toEqual({ input: 110, output: 22, reasoning: 5, cacheRead: 800, cacheWrite: 100 })
    expect(stats.cost).toBeCloseTo(0.75)
    expect(stats.cacheHitRatio).toBeCloseTo(800 / 1010)
    expect(stats.compactions).toBe(1)
    expect(stats.modelChanges).toBe(1)
  })

  it("leaves the cache hit ratio undefined when there is no prompt token", () => {
    expect(sessionStats(msgs([{ ...base("m1"), type: "user", text: "hi" }])).cacheHitRatio).toBeUndefined()
    expect(sessionStats([]).cacheHitRatio).toBeUndefined()
  })

  it("reports a ratio of 0 when prompt tokens exist but nothing was read from cache", () => {
    const stats = sessionStats(
      msgs([{ ...base("m1"), type: "assistant", model, content: [], tokens: usage(50, 1, 0, 0, 0) }]),
    )
    expect(stats.cacheHitRatio).toBe(0)
  })
})
