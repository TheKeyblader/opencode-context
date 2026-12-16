const DASH = "–"

/**
 * Compact token count: `999`, `1k`, `12.3k`, `999.9k`, `1M`, `1.2M`, `1B`.
 *
 * One decimal at most, never a trailing `.0`. A value that would round up to the next unit (`1000k`, `1000M`) shows in
 * that unit (`1M`, `1B`). Negative values keep their sign; `NaN` and infinities give an en dash. The output does not
 * depend on the locale.
 */
export function formatTokens(tokens: number): string {
  if (!Number.isFinite(tokens)) return DASH
  if (tokens < 0) return `-${formatTokens(-tokens)}`
  if (Math.round(tokens) < 1000) return String(Math.round(tokens))
  const units = [
    ["k", 1e3],
    ["M", 1e6],
    ["B", 1e9],
  ] as const
  for (const [suffix, size] of units) {
    const value = Math.round(tokens / (size / 10)) / 10
    if (value < 1000 || suffix === "B") return `${value}${suffix}`
  }
  throw new Error("unreachable")
}

/** Ratio as a percentage with at most one decimal (`0.2131` → `21.3%`, `0.5` → `50%`). Locale independent. */
export function formatPercent(ratio: number): string {
  if (!Number.isFinite(ratio)) return DASH
  // Same epsilon as `formatUSD`: 0.1005 * 1000 is 100.49999999999999 in binary.
  return `${Math.round(ratio * 1000 + Math.sign(ratio) * 1e-9) / 10}%`
}

/** Local time of day as `HH:mm`, built by hand so it does not depend on the locale. */
export function formatClock(time: number): string {
  const date = new Date(time)
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}

/** Milliseconds as seconds with one decimal (`3200` → `3.2`). Locale independent. */
export function formatSeconds(ms: number): string {
  return (Math.round(ms / 100) / 10).toFixed(1)
}

/**
 * A whole number with thousands grouped by a narrow no-break space (U+202F): `4 168`. Rounds to an integer, keeps the
 * sign, and gives an en dash for `NaN` and infinities. Locale independent.
 */
export function formatCount(count: number): string {
  if (!Number.isFinite(count)) return DASH
  const rounded = Math.round(count)
  return `${rounded < 0 ? "-" : ""}${String(Math.abs(rounded)).replace(/\B(?=(\d{3})+$)/g, " ")}`
}

/** A duration: `13 ms` below one second, else seconds with one decimal (`3.2 s`). Locale independent. */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms)) return DASH
  return Math.round(ms) < 1000 ? `${Math.round(ms)} ms` : `${formatSeconds(ms)} s`
}

/** Like {@link formatPercent}, but a whole number from 10% up (`21.3%` → `21%`), for small spaces. */
export function formatPercentShort(ratio: number): string {
  return Math.abs(ratio) >= 0.1 && Number.isFinite(ratio) ? `${Math.round(ratio * 100)}%` : formatPercent(ratio)
}

/**
 * Amount in US dollars rounded half up to the cent (`1.005` → `$1.01`); a positive amount that rounds to zero shows as
 * `<$0.01`. Locale independent.
 */
export function formatUSD(amount: number): string {
  if (!Number.isFinite(amount)) return DASH
  // The epsilon absorbs binary error such as 1.005 being stored as 1.00499999999999989...
  const cents = Math.round(amount * 100 + Math.sign(amount) * 1e-9)
  if (amount > 0 && cents === 0) return "<$0.01"
  const sign = cents < 0 ? "-" : ""
  const dollars = Math.floor(Math.abs(cents) / 100)
  const rest = String(Math.abs(cents) % 100).padStart(2, "0")
  return `${sign}$${dollars}.${rest}`
}
