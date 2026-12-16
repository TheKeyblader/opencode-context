import { describe, expect, it } from "vitest"
import { formatPercent, formatTokens, formatUSD } from "../src/core/format"

describe("formatTokens", () => {
  it.each([
    [0, "0"],
    [999, "999"],
    [1000, "1k"],
    [1049, "1k"],
    [1050, "1.1k"],
    [12_345, "12.3k"],
    [213_065, "213.1k"],
    [999_949, "999.9k"],
    // rounds up to 1000k, which must read as 1M
    [999_950, "1M"],
    [1_000_000, "1M"],
    [1_234_567, "1.2M"],
  ])("%d → %s", (tokens, expected) => {
    expect(formatTokens(tokens)).toBe(expected)
  })

  it("never shows 1000 for a fractional value just under 1k", () => {
    expect(formatTokens(999.6)).toBe("1k")
  })
})

describe("formatPercent", () => {
  it.each([
    [0, "0%"],
    [0.213065, "21.3%"],
    [0.5, "50%"],
    [1, "100%"],
    [1.234, "123.4%"],
  ])("%d → %s", (ratio, expected) => {
    expect(formatPercent(ratio)).toBe(expected)
  })
})

describe("formatUSD", () => {
  it.each([
    [0, "$0.00"],
    [0.001, "<$0.01"],
    [0.005, "$0.01"],
    [1.234, "$1.23"],
    [1234.5, "$1234.50"],
  ])("%d → %s", (amount, expected) => {
    expect(formatUSD(amount)).toBe(expected)
  })
})
