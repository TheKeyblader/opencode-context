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
    expect(fleetTree("root", [])).toEqual({ nodes: [], totals: { children: 0, running: 0, cost: 0 } })
  })

  it("orders depth-first, siblings by creation time, with depths", () => {
    const { nodes } = fleetTree("root", [
      session("c2", { parentID: "root", created: 20 }),
      session("g1", { parentID: "c1", created: 15 }),
      session("c1", { parentID: "root", created: 10 }),
      session("g2", { parentID: "c1", created: 12 }),
      session("gg", { parentID: "g2", created: 30 }),
    ])
    expect(nodes.map((n) => [n.id, n.depth])).toEqual([
      ["c1", 1],
      ["g2", 2],
      ["gg", 3],
      ["g1", 2],
      ["c2", 1],
    ])
  })

  it("hangs sessions with an unknown parent, or none, under the root", () => {
    const { nodes } = fleetTree("root", [
      session("a", { parentID: "gone", created: 2 }),
      session("b", { created: 1 }),
      session("root", { created: 0 }),
    ])
    expect(nodes.map((n) => [n.id, n.depth])).toEqual([
      ["b", 1],
      ["a", 1],
    ])
  })

  it("survives parent cycles and self-parents, listing every session once", () => {
    const { nodes } = fleetTree("root", [
      session("x", { parentID: "y", created: 1 }),
      session("y", { parentID: "x", created: 2 }),
      session("z", { parentID: "z", created: 3 }),
    ])
    expect(nodes.map((n) => n.id).sort()).toEqual(["x", "y", "z"])
    expect(nodes).toHaveLength(3)
  })

  it("totals sessions, running ones and the first-level cost only", () => {
    const { totals } = fleetTree("root", [
      session("c1", { parentID: "root", status: "running", cost: 5, created: 1 }),
      session("g1", { parentID: "c1", status: "running", cost: 2, created: 2 }),
      session("c2", { parentID: "root", cost: 1, created: 3 }),
    ])
    expect(totals).toEqual({ children: 3, running: 2, cost: 6 })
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
