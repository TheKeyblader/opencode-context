import { describe, expect, it } from "vitest"
import { barLayout } from "../src/core/bar"

describe("barLayout", () => {
  it("lays segments end to end, scaled to the limit", () => {
    const { rects } = barLayout([100, 300], 1000, undefined, 1000)
    expect(rects).toEqual([
      { x: 0, w: 100 },
      { x: 100, w: 300 },
    ])
  })

  it("clamps segments that overflow the limit to the bar width", () => {
    const { rects } = barLayout([800, 500, 100], 1000, undefined, 1000)
    expect(rects).toEqual([
      { x: 0, w: 800 },
      { x: 800, w: 200 },
      { x: 1000, w: 0 },
    ])
  })

  it("gives zero widths for a zero, negative or non-finite limit", () => {
    for (const limit of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const layout = barLayout([100], limit, 50)
      expect(layout.rects).toEqual([{ x: 0, w: 0 }])
      expect(layout.marker).toBeUndefined()
    }
  })

  it("places the marker on the scale, including exactly at the limit", () => {
    expect(barLayout([], 1000, 800, 500).marker).toBe(400)
    expect(barLayout([], 1000, 1000, 500).marker).toBe(500)
  })

  it("hides a marker beyond the limit or not positive", () => {
    expect(barLayout([], 1000, 1001).marker).toBeUndefined()
    expect(barLayout([], 1000, 0).marker).toBeUndefined()
    expect(barLayout([], 1000, undefined).marker).toBeUndefined()
  })
})
