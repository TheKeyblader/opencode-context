import type { SessionMessageAssistant, SessionMessageUser } from "@opencode/client"
import { describe, expect, it } from "vitest"
import { fleetTree, lastPrompt, type FleetInput } from "../src/core/fleet"

const session = (id: string, fields: Partial<FleetInput> = {}): FleetInput => ({
  id,
  title: `task ${id}`,
  agent: "explore",
  model: "m",
  status: "idle",
  cost: 1,
  created: 0,
  updated: 0,
  ...fields,
})

describe("fleetTree", () => {
  it("is empty for an empty family", () => {
    expect(fleetTree("root", [], 2)).toEqual({
      nodes: [],
      totals: { children: 0, running: 0, cost: 0, withRoot: 2 },
    })
  })

  it("orders depth-first, siblings by creation time, with depths", () => {
    const { nodes } = fleetTree(
      "root",
      [
        session("c2", { parentID: "root", created: 20 }),
        session("g1", { parentID: "c1", created: 15 }),
        session("c1", { parentID: "root", created: 10 }),
        session("g2", { parentID: "c1", created: 12 }),
        session("gg", { parentID: "g2", created: 30 }),
      ],
      0,
    )
    expect(nodes.map((n) => [n.id, n.depth])).toEqual([
      ["c1", 1],
      ["g2", 2],
      ["gg", 3],
      ["g1", 2],
      ["c2", 1],
    ])
  })

  it("mounted on a child, lists only its own descendants, not its parent or siblings", () => {
    const family = [
      session("root", { created: 0 }),
      session("c1", { parentID: "root", created: 1 }),
      session("c2", { parentID: "root", created: 2 }),
      session("g1", { parentID: "c1", created: 3 }),
      session("g2", { parentID: "c1", created: 4 }),
      session("gg", { parentID: "g1", created: 5 }),
      session("other", { parentID: "c2", created: 6 }),
    ]
    expect(fleetTree("c1", family, 0).nodes.map((n) => [n.id, n.depth])).toEqual([
      ["g1", 1],
      ["gg", 2],
      ["g2", 1],
    ])
    expect(fleetTree("c2", family, 0).nodes.map((n) => n.id)).toEqual(["other"])
    expect(fleetTree("gg", family, 0).nodes).toEqual([])
  })

  it("mounted on the root, lists everything below it", () => {
    const family = [
      session("c1", { parentID: "root", created: 1 }),
      session("g1", { parentID: "c1", created: 2 }),
      session("c2", { parentID: "root", created: 3 }),
    ]
    expect(fleetTree("root", family, 0).nodes.map((n) => n.id)).toEqual(["c1", "g1", "c2"])
  })

  it("leaves out sessions whose chain dangles, loops, or has no parent", () => {
    const { nodes } = fleetTree(
      "root",
      [
        session("ok", { parentID: "root", created: 1 }),
        session("lost", { parentID: "gone", created: 2 }),
        session("under-lost", { parentID: "lost", created: 3 }),
        session("none", { created: 4 }),
        session("x", { parentID: "y", created: 5 }),
        session("y", { parentID: "x", created: 6 }),
        session("z", { parentID: "z", created: 7 }),
        session("root", { parentID: "root" }),
      ],
      0,
    )
    expect(nodes.map((n) => n.id)).toEqual(["ok"])
  })

  it("totals descendants at every depth, running ones, and the cost with the root's own", () => {
    const { totals } = fleetTree(
      "root",
      [
        session("c1", { parentID: "root", status: "running", cost: 5, created: 1 }),
        session("g1", { parentID: "c1", status: "running", cost: 2, created: 2 }),
        session("c2", { parentID: "root", cost: 1, created: 3 }),
      ],
      10,
    )
    expect(totals).toEqual({ children: 3, running: 2, cost: 8, withRoot: 18 })
  })
})

describe("lastPrompt", () => {
  const time = { created: 1 }
  const model = { providerID: "p", id: "m" }
  const user = { id: "u", time, type: "user", text: "x" } satisfies SessionMessageUser
  const step = (id: string, input: number, read = 0, write = 0) =>
    ({
      id,
      time,
      type: "assistant",
      agent: "a",
      model,
      content: [],
      tokens: { input, output: 5, reasoning: 0, cache: { read, write } },
    }) satisfies SessionMessageAssistant

  it("is the prompt of the last real step", () => {
    expect(lastPrompt([user, step("a1", 100), step("a2", 10, 200, 30), step("a3", 0)])).toBe(240)
  })

  it("is undefined without steps", () => {
    expect(lastPrompt([])).toBeUndefined()
    expect(lastPrompt([user])).toBeUndefined()
  })
})
