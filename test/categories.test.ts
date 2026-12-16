import { describe, expect, it } from "vitest"
import { groupTotals, segments } from "../src/core/categories"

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

describe("groupTotals", () => {
  it("sums per group in display order, omits empty groups and shares add up to 1", () => {
    const totals = groupTotals(segments([bucket("files", 300), bucket("baseline", 100), bucket("chat", 100)]))
    expect(totals.map((t) => [t.group, t.tokens])).toEqual([
      ["setup", 100],
      ["conversation", 100],
      ["tools", 300],
    ])
    expect(totals.map((t) => t.share)).toEqual([0.2, 0.2, 0.6])
    expect(totals.reduce((sum, t) => sum + t.share, 0)).toBeCloseTo(1, 12)
  })

  it("puts unknown buckets in the tools group and leaves out groups without tokens", () => {
    const totals = groupTotals(segments([bucket("brand_new", 50), bucket("chat", 0)]))
    expect(totals).toEqual([{ group: "tools", tokens: 50, share: 1 }])
  })

  it("is empty when there are no segments", () => {
    expect(groupTotals([])).toEqual([])
  })
})
