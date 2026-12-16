import type {
  SessionMessageAgentSelected,
  SessionMessageAssistant,
  SessionMessageCompactionCompleted,
  SessionMessageCompactionFailed,
  SessionMessageInfo,
  SessionMessageLocationSwitched,
  SessionMessageModelSelected,
  SessionMessageShell,
  SessionMessageSkill,
  SessionMessageSynthetic,
  SessionMessageSystem,
  TokenUsageInfo,
} from "@opencode/client"
import { describe, expect, it } from "vitest"
import { contextEvents } from "../src/core/events"

const SECRET = "SECRET-CONTENT"
const model = { providerID: "anthropic", id: "claude" }
const usage = (input: number, output = 0) =>
  ({ input, output, reasoning: 0, cache: { read: 0, write: 0 } }) satisfies TokenUsageInfo
const time = (created: number, completed?: number) => ({ created, ...(completed && { completed }) })

// Typed builders: renaming a field the code reads in the generated types breaks these at compile time.
const assistant = (id: string, tokens?: TokenUsageInfo) =>
  ({
    id,
    time: time(1),
    type: "assistant",
    agent: "build",
    model,
    content: [],
    ...(tokens && { tokens }),
  }) satisfies SessionMessageAssistant
const compaction = (id: string, tokens?: TokenUsageInfo): SessionMessageCompactionCompleted => ({
  id,
  time: time(10),
  type: "compaction",
  status: "completed",
  reason: "auto",
  summary: SECRET,
  ...(tokens && { tokens }),
})
const failedCompaction = (id: string) =>
  ({
    id,
    time: time(11),
    type: "compaction",
    status: "failed",
    reason: "manual",
    error: { type: "x", message: SECRET },
  }) satisfies SessionMessageCompactionFailed
const runningCompaction = (id: string) =>
  ({ id, time: time(12), type: "compaction", status: "running", reason: "auto", summary: SECRET }) as SessionMessageInfo
const modelSwitched = (id: string) =>
  ({
    id,
    time: time(13),
    type: "model-switched",
    model: { providerID: "anthropic", id: "opus" },
    previous: model,
  }) satisfies SessionMessageModelSelected
const agentSwitched = (id: string) =>
  ({
    id,
    time: time(14),
    type: "agent-switched",
    agent: "plan",
    previous: "build",
  }) satisfies SessionMessageAgentSelected
const locationSwitched = (id: string) =>
  ({
    id,
    time: time(15),
    type: "location-switched",
    location: { directory: `C:\\${SECRET}` },
    subpath: SECRET,
  }) satisfies SessionMessageLocationSwitched
const system = (id: string) =>
  ({ id, time: time(16), type: "system", text: "12345", description: SECRET }) satisfies SessionMessageSystem
const synthetic = (id: string) =>
  ({ id, time: time(17), type: "synthetic", text: "123", description: SECRET }) satisfies SessionMessageSynthetic
const skill = (id: string) =>
  ({
    id,
    time: time(18),
    type: "skill",
    skill: "review",
    name: "Review",
    text: "1234567",
  }) satisfies SessionMessageSkill
const shell = (id: string) =>
  ({
    id,
    time: time(20, 23),
    type: "shell",
    shellID: "s1",
    command: SECRET,
    status: "exited",
    exit: 0,
    output: { output: SECRET, cursor: 0, size: 1, truncated: false },
  }) satisfies SessionMessageShell

describe("contextEvents", () => {
  it("is empty without events", () => {
    expect(contextEvents([])).toEqual([])
    expect(contextEvents([assistant("a1", usage(5))])).toEqual([])
  })

  it("maps every kind to its fields", () => {
    const events = contextEvents([
      compaction("c1", usage(100, 20)),
      failedCompaction("c2"),
      runningCompaction("c3"),
      modelSwitched("m1"),
      agentSwitched("g1"),
      locationSwitched("l1"),
      system("s1"),
      synthetic("s2"),
      skill("k1"),
      shell("h1"),
    ]).reverse()
    expect(events.map(({ messageID, time: t, beforeStep, delta, ...fields }) => [messageID, t, fields])).toEqual([
      ["c1", 10, { kind: "compaction", reason: "auto", status: "completed", tokens: 120 }],
      ["c2", 11, { kind: "compaction", reason: "manual", status: "failed", tokens: undefined }],
      ["c3", 12, { kind: "compaction", reason: "auto", status: "running", tokens: undefined }],
      ["m1", 13, { kind: "model", model: "anthropic/opus", previous: "anthropic/claude" }],
      ["g1", 14, { kind: "agent", agent: "plan", previous: "build" }],
      ["l1", 15, { kind: "location" }],
      ["s1", 16, { kind: "injected", source: "system", chars: 5 }],
      ["s2", 17, { kind: "injected", source: "synthetic", chars: 3 }],
      ["k1", 18, { kind: "skill", skill: "review", name: "Review", chars: 7 }],
      ["h1", 20, { kind: "shell", status: "exited", exit: 0, durationMs: 3 }],
    ])
  })

  it("lists newest first and attaches each event to the next real step with that step's delta", () => {
    const events = contextEvents([
      assistant("a1", usage(500)),
      compaction("c1"),
      assistant("a2", usage(0, 9)),
      modelSwitched("m1"),
      assistant("a3", usage(300)),
      shell("h1"),
    ])
    expect(events.map((e) => [e.messageID, e.beforeStep, e.delta])).toEqual([
      ["h1", undefined, undefined],
      ["m1", 2, -200],
      ["c1", 2, -200],
    ])
  })

  it("never copies text, descriptions, summaries, commands, outputs, errors or paths", () => {
    const events = contextEvents([
      compaction("c1"),
      failedCompaction("c2"),
      runningCompaction("c3"),
      locationSwitched("l1"),
      system("s1"),
      synthetic("s2"),
      shell("h1"),
      assistant("a1", usage(1)),
    ])
    expect(events).toHaveLength(7)
    expect(JSON.stringify(events)).not.toContain(SECRET)
  })
})
