import { describe, expect, it } from "vitest"
import { describeShape, isShape } from "../src/core/shape"

const SECRET = "SECRET-token-1234"

describe("describeShape", () => {
  it("never leaks free text, whatever the nesting", () => {
    const event = {
      system: [
        { type: "text", text: SECRET, metadata: { experimental: { instructions: [{ key: "a", text: SECRET }] } } },
      ],
      messages: [{ role: "user", content: [{ type: "text", text: SECRET }] }],
      tools: { search_files: { description: SECRET } },
      name: SECRET,
      list: [SECRET, [SECRET]],
      longEnum: { type: SECRET.repeat(10) },
    }
    expect(JSON.stringify(describeShape(event))).not.toContain(SECRET)
  })

  it("does not keep titles or labels, which can be file paths", () => {
    const text = JSON.stringify(describeShape({ title: SECRET, label: SECRET, wire: SECRET, meta: { label: SECRET } }))
    expect(text).not.toContain(SECRET)
  })

  it("keeps record keys such as tool names", () => {
    const shape = describeShape({ tools: { search_files: { description: SECRET } } })
    expect(JSON.stringify(shape)).toContain("search_files")
  })

  it("does not keep key values, which can be file paths", () => {
    expect(JSON.stringify(describeShape({ key: "/home/me/secret/AGENTS.md" }))).not.toContain("secret")
  })

  it("keeps short allow-listed values and drops long ones", () => {
    const shape = describeShape({ type: "text", role: "user", name: "alice", long: 1, kind: "x".repeat(65) })
    const props = (shape as unknown as { props: Record<string, { v?: unknown; len?: number }> }).props
    expect(props.type?.v).toBe("text")
    expect(props.role?.v).toBe("user")
    expect(props.name).toEqual({ t: "string", len: 5 })
    expect(props.kind).toEqual({ t: "string", len: 65 })
  })

  it("keeps numbers, booleans and null, and marks functions", () => {
    const shape = describeShape({ input: 1200, ok: true, none: null, fn() {} })
    expect(shape).toEqual({
      t: "object",
      props: {
        input: { t: "number", v: 1200 },
        ok: { t: "boolean", v: true },
        none: { t: "null" },
        fn: { t: "function" },
      },
    })
  })

  it("samples the first and last 3 items of long arrays with their index", () => {
    const shape = describeShape([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) as unknown as { len: number; items: { i: number }[] }
    expect(shape.len).toBe(10)
    expect(shape.items.map((item) => item.i)).toEqual([0, 1, 2, 7, 8, 9])
  })

  it("lists every item of short arrays once", () => {
    const shape = describeShape([1, 2, 3, 4, 5, 6]) as unknown as { items: { i: number }[] }
    expect(shape.items.map((item) => item.i)).toEqual([0, 1, 2, 3, 4, 5])
  })

  it("stops at the depth limit", () => {
    const deep = { a: { b: { c: { d: 1 } } } }
    expect(describeShape(deep, { maxDepth: 2 })).toEqual({
      t: "object",
      props: { a: { t: "object", props: { b: { t: "depth" } } } },
    })
  })

  it("survives cycles but describes a shared (non-cyclic) reference twice", () => {
    const loop: Record<string, unknown> = { n: 1 }
    loop.self = loop
    expect(describeShape(loop)).toEqual({ t: "object", props: { n: { t: "number", v: 1 }, self: { t: "cycle" } } })

    const shared = { n: 1 }
    const shape = describeShape({ a: shared, b: shared }) as unknown as { props: Record<string, { t: string }> }
    expect(shape.props.a?.t).toBe("object")
    expect(shape.props.b?.t).toBe("object")
  })

  describe("isShape", () => {
    it("accepts what describeShape produces", () => {
      const loop: Record<string, unknown> = { type: "text", n: NaN, inf: -Infinity, big: 1n, f() {} }
      loop.self = loop
      const rich = {
        loop,
        role: "user",
        list: Array.from({ length: 10 }, (_, i) => ({ kind: "a", i })),
        deep: { a: { b: { c: { d: { e: { f: { g: { h: { i: 1 } } } } } } } } },
        text: SECRET,
        nothing: null,
        undef: undefined,
        ok: true,
      }
      expect(isShape(describeShape(rich))).toBe(true)
    })

    it("rejects raw values and free text", () => {
      expect(isShape({ text: SECRET })).toBe(false)
      expect(isShape({ t: "string", len: 3, v: "abc" })).toBe(false)
      expect(isShape({ t: "object", props: { text: { t: "string", len: 3, v: "abc" } } })).toBe(false)
    })

    it("rejects a string value inside array items, even under an enum-like property", () => {
      const node = { t: "array", len: 1, items: [{ i: 0, v: { t: "string", len: 4, v: "text" } }] }
      expect(isShape(node)).toBe(false)
    })

    it("rejects unknown fields and kinds", () => {
      expect(isShape({ t: "number", v: 1, extra: SECRET })).toBe(false)
      expect(isShape({ t: "object", props: {}, extra: 1 })).toBe(false)
      expect(isShape({ t: "mystery" })).toBe(false)
      expect(isShape({ t: "number", v: "12" })).toBe(false)
    })
  })
})
