import { describe, expect, it } from "vitest"
import { segments } from "../src/core/categories"

const bucket = (id: string, tokens = 10, count = 1) => ({ id, tokens, count })

const EXPECTED: Array<[string, string]> = [
  ["baseline", "setup"],
  ["agents_global", "setup"],
  ["agents_local", "setup"],
  ["mcp", "setup"],
  ["cm_catalog", "setup"],
  ["skills", "setup"],
  ["chat", "conversation"],
  ["reasoning", "conversation"],
  ["notices", "conversation"],
  ["compaction", "conversation"],
  ["files", "tools"],
  ["shell", "tools"],
  ["codemode", "tools"],
  ["agents", "tools"],
  ["media", "tools"],
]

describe("segments", () => {
  it("puts every known id in its group and in the stable display order, whatever the input order", () => {
    const result = segments([...EXPECTED].reverse().map(([id]) => bucket(id)))
    expect(result.map((s) => [s.id, s.group])).toEqual(EXPECTED)
    expect(result.map((s) => s.label)).toEqual(EXPECTED.map(([id]) => `bucket.${id}`))
  })

  it("merges unknown ids into one `other` segment of the tools group, placed last, keeping the total exact", () => {
    const input = [bucket("zzz_new", 7, 2), bucket("files", 100, 3), bucket("another", 5, 1), bucket("chat", 20)]
    const result = segments(input)
    expect(result.map((s) => s.id)).toEqual(["chat", "files", "other"])
    expect(result.at(-1)).toMatchObject({ id: "other", group: "tools", tokens: 12, count: 3 })
    expect(result.reduce((n, s) => n + s.tokens, 0)).toBe(input.reduce((n, b) => n + b.tokens, 0))
  })

  it("drops zero-token buckets, including an `other` that sums to zero", () => {
    expect(segments([bucket("files", 0), bucket("chat", 4), bucket("unknown", 0)]).map((s) => s.id)).toEqual(["chat"])
  })

  it("sums duplicate ids and does not treat object prototype keys as known", () => {
    const result = segments([bucket("chat", 3, 1), bucket("chat", 4, 2), bucket("constructor", 5)])
    expect(result.find((s) => s.id === "chat")).toMatchObject({ tokens: 7, count: 3 })
    expect(result.find((s) => s.id === "other")?.tokens).toBe(5)
  })

  it("returns nothing for no buckets", () => {
    expect(segments([])).toEqual([])
  })
})
