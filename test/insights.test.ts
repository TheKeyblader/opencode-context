import { describe, expect, it } from "vitest"
import { dayRanges, heatmapWeeks, localDate, topSessions, type SessionCostInput } from "../src/core/insights"

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()

describe("dayRanges", () => {
  it("gives the last days oldest first, each from local midnight to its last millisecond", () => {
    const ranges = dayRanges(at(2024, 5, 10, 15), 3)
    expect(ranges.map((r) => localDate(r.from))).toEqual(["2024-05-08", "2024-05-09", "2024-05-10"])
    expect(ranges[0]!.from).toBe(new Date(2024, 4, 8).getTime())
    expect(ranges[0]!.to + 1).toBe(ranges[1]!.from)
    expect(ranges[2]!.to + 1).toBe(new Date(2024, 4, 11).getTime())
  })

  it("crosses month and year ends", () => {
    expect(dayRanges(at(2024, 1, 2), 4).map((r) => localDate(r.from))).toEqual([
      "2023-12-30",
      "2023-12-31",
      "2024-01-01",
      "2024-01-02",
    ])
  })
})

const info = (id: string, cost: number, fields: Partial<SessionCostInput> = {}): SessionCostInput => ({
  id,
  title: `t-${id}`,
  cost,
  time: { created: 1, updated: 100 },
  ...fields,
})

describe("topSessions", () => {
  it("sums sub-agents under their root and ranks roots by total cost", () => {
    const top = topSessions(
      [info("a", 1), info("a1", 5, { parentID: "a" }), info("a2", 2, { parentID: "a1" }), info("b", 4), info("c", 0.5)],
      0,
      10,
    )
    expect(top.map((t) => [t.id, t.cost, t.sessions])).toEqual([
      ["a", 8, 3],
      ["b", 4, 1],
      ["c", 0.5, 1],
    ])
    expect(top[0]!.title).toBe("t-a")
  })

  it("keeps a session whose parent is outside the list as its own entry", () => {
    const top = topSessions([info("x", 3, { parentID: "gone" })], 0, 10)
    expect(top.map((t) => [t.id, t.cost])).toEqual([["x", 3]])
  })

  it("survives a parent cycle", () => {
    const top = topSessions([info("p", 1, { parentID: "q" }), info("q", 2, { parentID: "p" })], 0, 10)
    expect(top).toHaveLength(1)
    expect(top[0]!.cost).toBe(3)
  })

  it("keeps roots updated in range and limits the result", () => {
    const list = [
      info("old", 9, { time: { created: 1, updated: 10 } }),
      info("new1", 1, { time: { created: 1, updated: 200 } }),
      info("new2", 2, { time: { created: 1, updated: 300 } }),
    ]
    expect(topSessions(list, 150, 10).map((t) => t.id)).toEqual(["new2", "new1"])
    expect(topSessions(list, 150, 1).map((t) => t.id)).toEqual(["new2"])
  })
})

describe("heatmapWeeks", () => {
  // 2024-05-08 is a Wednesday.
  const from = at(2024, 5, 8)
  const to = at(2024, 5, 21)

  it("lays out Monday-to-Sunday weeks around the range, marking the days outside it", () => {
    const weeks = heatmapWeeks([], from, to)
    expect(weeks).toHaveLength(3)
    expect(weeks.every((week) => week.length === 7)).toBe(true)
    expect(weeks[0]![0]).toMatchObject({ date: "2024-05-06", outside: true })
    expect(weeks[0]![2]).toMatchObject({ date: "2024-05-08", outside: false })
    expect(weeks[2]![1]).toMatchObject({ date: "2024-05-21", outside: false })
    expect(weeks[2]![2]).toMatchObject({ date: "2024-05-22", outside: true })
  })

  it("gives level 0 to idle days and spreads active days over 1 to 4 by quartiles", () => {
    const activity = [10, 20, 30, 40, 50, 60, 70, 80].map((steps, i) => ({ date: `2024-05-${10 + i}`, steps }))
    const cells = heatmapWeeks(activity, from, to).flat()
    const level = (date: string) => cells.find((c) => c.date === date)!.level
    expect(level("2024-05-09")).toBe(0)
    expect(level("2024-05-10")).toBe(1)
    expect(level("2024-05-11")).toBe(1)
    expect(level("2024-05-12")).toBe(2)
    expect(level("2024-05-14")).toBe(3)
    expect(level("2024-05-17")).toBe(4)
  })

  it("ignores activity outside the range", () => {
    const cells = heatmapWeeks([{ date: "2024-05-06", steps: 99 }], from, to).flat()
    expect(cells.find((c) => c.date === "2024-05-06")).toMatchObject({ steps: 0, level: 0, outside: true })
  })

  it("gives one week for a single day", () => {
    expect(heatmapWeeks([{ date: "2024-05-08", steps: 5 }], from, from)).toHaveLength(1)
  })
})
