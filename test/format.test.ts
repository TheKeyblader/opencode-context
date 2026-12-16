import { describe, expect, it } from "vitest"
import {
  formatClock,
  formatCount,
  formatDuration,
  formatSeconds,
  formatPercent,
  formatPercentShort,
  formatTokens,
  formatUSD,
} from "../src/core/format"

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
    [999_949_999, "999.9M"],
    // rounds up to 1000M, which must read as 1B
    [999_999_999, "1B"],
    [1_000_000_000, "1B"],
    [2_500_000_000, "2.5B"],
    [1_500_000_000_000, "1500B"],
    [-1234, "-1.2k"],
    [-999, "-999"],
    [-999_999_999, "-1B"],
    [Number.NaN, "–"],
    [Number.POSITIVE_INFINITY, "–"],
    [Number.NEGATIVE_INFINITY, "–"],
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
    // 0.1005 * 1000 is 100.49999999999999 in binary; it must still round half up
    [0.1005, "10.1%"],
    [Number.NaN, "–"],
  ])("%d → %s", (ratio, expected) => {
    expect(formatPercent(ratio)).toBe(expected)
  })
})

describe("formatCount", () => {
  it.each([
    [0, "0"],
    [999, "999"],
    [1000, "1 000"],
    [4168, "4 168"],
    [1_234_567, "1 234 567"],
    [999.6, "1 000"],
    [-12_345, "-12 345"],
    [Number.NaN, "–"],
    [Number.POSITIVE_INFINITY, "–"],
  ])("%d → %s", (count, expected) => {
    expect(formatCount(count)).toBe(expected)
  })
})

describe("formatDuration", () => {
  it.each([
    [0, "0 ms"],
    [13, "13 ms"],
    [999, "999 ms"],
    [999.6, "1.0 s"],
    [1000, "1.0 s"],
    [3200, "3.2 s"],
    [Number.NaN, "–"],
  ])("%d → %s", (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected)
  })
})

describe("formatClock and formatSeconds", () => {
  it("pads local hours and minutes", () => {
    expect(formatClock(new Date(2024, 0, 2, 4, 5).getTime())).toBe("04:05")
    expect(formatClock(new Date(2024, 0, 2, 14, 32).getTime())).toBe("14:32")
  })

  it("shows seconds with one decimal", () => {
    expect(formatSeconds(3200)).toBe("3.2")
    expect(formatSeconds(0)).toBe("0.0")
    expect(formatSeconds(1950)).toBe("2.0")
  })
})

describe("formatPercentShort", () => {
  it.each([
    [0.0613, "6.1%"],
    [0.0999, "10%"],
    [0.1, "10%"],
    [0.213, "21%"],
    [1.234, "123%"],
    [-0.213, "-21%"],
    [-0.05, "-5%"],
    [Number.NaN, "–"],
    [Number.POSITIVE_INFINITY, "–"],
  ])("%d → %s", (ratio, expected) => {
    expect(formatPercentShort(ratio)).toBe(expected)
  })
})

describe("formatUSD", () => {
  it.each([
    [0, "$0.00"],
    [0.001, "<$0.01"],
    [0.004, "<$0.01"],
    [0.005, "$0.01"],
    [0.015, "$0.02"],
    [1.005, "$1.01"],
    [1.234, "$1.23"],
    [1234.5, "$1234.50"],
    [-1.5, "-$1.50"],
    [Number.NaN, "–"],
  ])("%d → %s", (amount, expected) => {
    expect(formatUSD(amount)).toBe(expected)
  })
})
