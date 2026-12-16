import { afterAll, beforeAll, describe, expect, it } from "vitest"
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

  it("survives a parent cycle, rooting it at the lowest id", () => {
    const top = topSessions([info("q", 2, { parentID: "p" }), info("p", 1, { parentID: "q" })], 0, 10)
    expect(top.map((t) => [t.id, t.title, t.cost, t.sessions])).toEqual([["p", "t-p", 3, 2]])
  })

  it("puts a session that leads into a cycle in the cycle's group, rooted inside the cycle", () => {
    // "0" sorts before both cycle members but is not part of the cycle.
    const top = topSessions(
      [info("0", 1, { parentID: "b" }), info("b", 2, { parentID: "c" }), info("c", 4, { parentID: "b" })],
      0,
      10,
    )
    expect(top.map((t) => [t.id, t.cost, t.sessions])).toEqual([["b", 7, 3]])
  })

  it("keeps a group whose root is old but whose sub-agents ran in range, and drops one with nothing in range", () => {
    const list = [
      info("root", 5, { time: { created: 1, updated: 10 } }),
      info("child", 3, { parentID: "root", time: { created: 2, updated: 200 } }),
      info("stale", 9, { time: { created: 1, updated: 20 } }),
    ]
    const top = topSessions(list, 150, 10)
    expect(top.map((t) => [t.id, t.cost, t.updated])).toEqual([["root", 8, 200]])
  })

  it("shows a child whose root was not read as a group of its own, and limits the result", () => {
    const list = [
      info("new1", 1, { time: { created: 1, updated: 200 } }),
      info("new2", 2, { time: { created: 1, updated: 300 } }),
      info("orphan", 0.5, { parentID: "older-root", time: { created: 1, updated: 250 } }),
    ]
    expect(topSessions(list, 150, 10).map((t) => t.id)).toEqual(["new2", "new1", "orphan"])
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

describe("across a DST change in Europe/Paris", () => {
  const original = process.env.TZ
  beforeAll(() => {
    process.env.TZ = "Europe/Paris"
  })
  afterAll(() => {
    if (original === undefined) delete process.env.TZ
    else process.env.TZ = original
  })

  const HOUR = 3_600_000
  const isMidnight = (time: number) => {
    const date = new Date(time)
    return date.getHours() === 0 && date.getMinutes() === 0 && date.getSeconds() === 0
  }

  it("starts every day at local midnight, with a 23 h day in March and a 25 h day in October", () => {
    for (const [now, length] of [
      [at(2024, 3, 31, 15), 23],
      [at(2024, 10, 27, 15), 25],
    ] as const) {
      const days = dayRanges(now, 3)
      expect(days.every((day) => isMidnight(day.from))).toBe(true)
      expect(days.every((day, i) => i === 0 || days[i - 1]!.to + 1 === day.from)).toBe(true)
      const last = days[2]!
      expect((last.to + 1 - last.from) / HOUR).toBe(length)
      expect(localDate(last.from)).toBe(localDate(now))
    }
  })

  it("keeps seven cells per week and one cell per date through both changes", () => {
    for (const [from, to, first, last] of [
      [at(2024, 3, 25), at(2024, 4, 3), "2024-03-25", "2024-04-07"],
      [at(2024, 10, 21), at(2024, 10, 30), "2024-10-21", "2024-11-03"],
    ] as const) {
      const cells = heatmapWeeks([], from, to).flat()
      expect(cells.length % 7).toBe(0)
      expect(cells[0]!.date).toBe(first)
      expect(cells.at(-1)!.date).toBe(last)
      expect(new Set(cells.map((c) => c.date)).size).toBe(cells.length)
    }
  })
})
