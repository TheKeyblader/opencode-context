/**
 * Compact token count: `999`, `1k`, `12.3k`, `999.9k`, `1M`, `1.2M`.
 *
 * One decimal at most, never a trailing `.0`. A value that would round up to `1000k` becomes `1M`. The output does not
 * depend on the locale.
 */
export function formatTokens(tokens: number): string {
  if (Math.round(tokens) < 1000) return String(Math.round(tokens))
  const thousands = Math.round(tokens / 100) / 10
  if (thousands < 1000) return `${thousands}k`
  return `${Math.round(tokens / 100_000) / 10}M`
}

/** Ratio as a percentage with at most one decimal (`0.2131` → `21.3%`, `0.5` → `50%`). Locale independent. */
export function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 1000) / 10}%`
}

/** Amount in US dollars with two decimals; a positive amount under one cent shows as `<$0.01`. Locale independent. */
export function formatUSD(amount: number): string {
  if (amount > 0 && amount < 0.005) return "<$0.01"
  return `$${amount.toFixed(2)}`
}
