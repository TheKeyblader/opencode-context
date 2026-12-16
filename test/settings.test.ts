import { describe, expect, it } from "vitest"
import {
  CARD_IDS,
  defaultCards,
  defaultSettings,
  moveCard,
  normaliseCards,
  resolveSettings,
} from "../src/core/settings"

describe("defaultCards", () => {
  it("lists every card once, shown, with today's open or closed defaults", () => {
    const cards = defaultCards()
    expect(cards.map((c) => c.id)).toEqual([...CARD_IDS])
    expect(cards.every((c) => c.shown)).toBe(true)
    expect(Object.fromEntries(cards.map((c) => [c.id, c.open]))).toMatchObject({
      events: "closed",
      files: "closed",
      commands: "closed",
      fleet: "auto",
      current: "open",
    })
  })
})

describe("normaliseCards", () => {
  it("gives the defaults for nothing stored", () => {
    expect(normaliseCards(undefined)).toEqual(defaultCards())
    expect(normaliseCards([])).toEqual(defaultCards())
  })

  it("keeps the stored order and values, and appends cards added since in their default order", () => {
    const cards = normaliseCards([
      { id: "stats", shown: false, open: "open" },
      { id: "files", shown: true, open: "open" },
    ])
    expect(cards.map((c) => c.id)).toEqual([
      "stats",
      "files",
      "current",
      "timeline",
      "events",
      "commands",
      "fleet",
      "tokens",
    ])
    expect(cards[0]).toEqual({ id: "stats", shown: false, open: "open" })
    expect(cards[1]).toEqual({ id: "files", shown: true, open: "open" })
  })

  it("drops unknown and repeated ids", () => {
    const cards = normaliseCards([
      { id: "gone", shown: true, open: "open" },
      { id: "fleet", shown: false, open: "closed" },
      { id: "fleet", shown: true, open: "open" },
    ])
    expect(cards.map((c) => c.id)).not.toContain("gone")
    expect(cards.filter((c) => c.id === "fleet")).toEqual([{ id: "fleet", shown: false, open: "closed" }])
    expect(cards).toHaveLength(CARD_IDS.length)
  })

  it("replaces missing or invalid fields with defaults, and allows `auto` for fleet only", () => {
    const cards = normaliseCards([
      { id: "events", shown: "yes", open: "auto" },
      { id: "fleet", open: "auto" },
      { id: "files", open: 3 },
    ])
    expect(cards.find((c) => c.id === "events")).toEqual({ id: "events", shown: true, open: "closed" })
    expect(cards.find((c) => c.id === "fleet")).toEqual({ id: "fleet", shown: true, open: "auto" })
    expect(cards.find((c) => c.id === "files")).toEqual({ id: "files", shown: true, open: "closed" })
  })
})

describe("resolveSettings", () => {
  it("is the defaults for an empty or older value", () => {
    expect(resolveSettings(undefined)).toEqual(defaultSettings())
    expect(resolveSettings({ cards: [] })).toEqual(defaultSettings())
  })

  it("keeps valid timeline and indicator values and replaces invalid ones", () => {
    expect(resolveSettings({ timeline: { mode: "delta", unit: "turn" }, indicator: false })).toMatchObject({
      timeline: { mode: "delta", unit: "turn" },
      indicator: false,
    })
    expect(resolveSettings({ timeline: { mode: "x", unit: 1 }, indicator: "no" })).toMatchObject({
      timeline: { mode: "total", unit: "step" },
      indicator: true,
    })
  })
})

describe("moveCard", () => {
  const ids = (cards: ReadonlyArray<{ id: string }>) => cards.map((c) => c.id)

  it("swaps with the neighbour and leaves the input alone", () => {
    const cards = defaultCards()
    expect(ids(moveCard(cards, "events", -1)).slice(0, 3)).toEqual(["current", "events", "timeline"])
    expect(ids(moveCard(cards, "events", 1)).slice(1, 4)).toEqual(["timeline", "files", "events"])
    expect(ids(cards)).toEqual([...CARD_IDS])
  })

  it("does nothing past either end or for an unknown id", () => {
    const cards = defaultCards()
    expect(ids(moveCard(cards, "current", -1))).toEqual([...CARD_IDS])
    expect(ids(moveCard(cards, "stats", 1))).toEqual([...CARD_IDS])
    expect(ids(moveCard(cards, "nope", 1))).toEqual([...CARD_IDS])
  })
})
