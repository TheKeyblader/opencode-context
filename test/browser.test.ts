import type {
  SessionContextUsageRawPart,
  SessionMessageAssistant,
  SessionMessageUser,
  SessionMessageToolStateCompleted,
} from "@opencode/client"
import { describe, expect, it } from "vitest"
import { browseGroups, clip, diffParts, partKey, resolveMessagePart } from "../src/core/browser"

const part = (fields: Partial<SessionContextUsageRawPart> & { tokens: number }): SessionContextUsageRawPart => ({
  index: 0,
  slot: "messages",
  wire: "w",
  role: "assistant",
  category: "chat",
  title: "t",
  chars: 0,
  offsetTokens: 0,
  ...fields,
})

describe("browseGroups", () => {
  it("groups in display order, sorts items by tokens, and maps unknown categories to other", () => {
    const groups = browseGroups([
      part({ category: "files", tokens: 5 }),
      part({ category: "baseline", tokens: 1 }),
      part({ category: "files", tokens: 9 }),
      part({ category: "brand_new" as never, tokens: 2 }),
    ])
    expect(groups.map((g) => [g.id, g.group, g.tokens])).toEqual([
      ["baseline", "setup", 1],
      ["files", "tools", 14],
      ["other", "tools", 2],
    ])
    expect(groups[1]!.items.map((p) => p.tokens)).toEqual([9, 5])
  })
})

describe("partKey", () => {
  const tool = part({ tokens: 1, index: 7, ref: { kind: "part", messageID: "m1", partID: "p1", toolName: "read" } })

  it("ignores what shifts between refreshes", () => {
    expect(partKey({ ...tool, index: 99, offsetTokens: 12345, tokens: 50 })).toBe(partKey(tool))
  })

  it("tells apart parts of the same message and system slices by title", () => {
    const other = { ...tool, ref: { ...tool.ref!, partID: "p2" } }
    const text = part({ tokens: 1, ref: { kind: "part", messageID: "m1", index: 0 } })
    const text2 = part({ tokens: 1, ref: { kind: "part", messageID: "m1", index: 1 } })
    const keys = [tool, other, text, text2].map(partKey)
    expect(new Set(keys).size).toBe(4)
    const a = part({ tokens: 1, slot: "system", role: "system", title: "A" })
    expect(partKey(a)).not.toBe(partKey({ ...a, title: "B" }))
    expect(partKey(a)).not.toBe(partKey({ ...a, slot: "tools" }))
  })
})

describe("diffParts", () => {
  const a = part({ tokens: 10, ref: { kind: "message", messageID: "a" } })
  const b = part({ tokens: 20, ref: { kind: "message", messageID: "b" } })

  it("is undefined for the first fetch", () => {
    expect(diffParts(undefined, [a])).toBeUndefined()
  })

  it("flags new parts and growth, and ignores unchanged or smaller parts", () => {
    const c = part({ tokens: 3, ref: { kind: "message", messageID: "c" } })
    const diff = diffParts([a, b], [{ ...a, tokens: 15 }, { ...b, tokens: 5 }, c])!
    expect(diff.get(partKey(a))).toEqual({ grew: 5 })
    expect(diff.get(partKey(b))).toBeUndefined()
    expect(diff.get(partKey(c))).toBe("new")
    expect(diffParts([a], [a])!.size).toBe(0)
  })
})

describe("resolveMessagePart", () => {
  const time = { created: 1 }
  const state = {
    status: "completed",
    input: { path: "a.ts" },
    content: [
      { type: "text", text: "line 1" },
      { type: "file", uri: "file:///x", mime: "image/png", name: "x.png" },
    ],
  } satisfies SessionMessageToolStateCompleted
  const assistant = {
    id: "m2",
    time,
    type: "assistant",
    agent: "build",
    model: { providerID: "p", id: "m" },
    content: [
      { type: "reasoning", text: "think" },
      { type: "text", text: "answer" },
      { type: "tool", id: "call1", name: "read", state, time },
    ],
  } satisfies SessionMessageAssistant
  const user = { id: "m1", time, type: "user", text: "hello" } satisfies SessionMessageUser

  it("reads user text", () => {
    expect(resolveMessagePart(user, { kind: "message" })).toEqual({ kind: "user", text: "hello" })
  })

  it("finds a tool part by id and formats input and output", () => {
    const resolved = resolveMessagePart(assistant, { kind: "part", partID: "call1" })
    expect(resolved).toEqual({
      kind: "tool",
      input: JSON.stringify({ path: "a.ts" }, null, 2),
      output: "line 1\n[x.png · image/png]",
    })
  })

  it("finds text and reasoning by content index, and returns undefined when nothing matches", () => {
    expect(resolveMessagePart(assistant, { kind: "part", index: 1 })).toEqual({ kind: "text", text: "answer" })
    expect(resolveMessagePart(assistant, { kind: "part", index: 0 })).toEqual({ kind: "reasoning", text: "think" })
    expect(resolveMessagePart(assistant, { kind: "part", index: 9 })).toBeUndefined()
    expect(resolveMessagePart(assistant, { kind: "part", partID: "nope" })).toBeUndefined()
    expect(resolveMessagePart(undefined, { kind: "part", index: 0 })).toBeUndefined()
  })
})

describe("clip", () => {
  it("cuts long text and reports what was dropped", () => {
    expect(clip("abcdef", 4)).toEqual({ text: "abcd", omitted: 2 })
    expect(clip("abcd", 4)).toEqual({ text: "abcd", omitted: 0 })
  })
})
