import type { CategoryGroup, CategoryID } from "../../core/categories"

/**
 * Fixed colours, one hue per group (setup: blue, conversation: green, tools: orange) and one shade per segment.
 * Mid-lightness shades stay readable on light and dark themes; the host documents no theme variables to follow.
 */
const COLORS: Record<CategoryID, string> = {
  baseline: "#1d4ed8",
  agents_global: "#2563eb",
  agents_local: "#3b82f6",
  mcp: "#60a5fa",
  cm_catalog: "#0ea5e9",
  skills: "#38bdf8",
  chat: "#15803d",
  reasoning: "#22a355",
  notices: "#4ade80",
  compaction: "#86c9a0",
  files: "#c2410c",
  shell: "#ea580c",
  codemode: "#f97316",
  agents: "#fb923c",
  media: "#fbbf24",
  other: "#9ca3af",
}

/** Base hue of each group, for group headings. */
const GROUP_COLORS: Record<CategoryGroup, string> = { setup: "#2563eb", conversation: "#15803d", tools: "#ea580c" }

/** Colours of the token kinds in the Token Stats composition bar. */
export const TOKEN_COLORS = {
  input: "#2563eb",
  cacheRead: "#16a34a",
  cacheWrite: "#eab308",
  output: "#ea580c",
  reasoning: "#a855f7",
} as const

/** Colours of the Timeline: bars, growth and shrinkage in Delta mode, and the two kinds of marker. */
export const TIMELINE_COLORS = {
  bar: "#3b82f6",
  up: "#ea580c",
  down: "#16a34a",
  compaction: "#a855f7",
  model: "#eab308",
} as const

/** Fill of empty tracks and borders of frames: the text colour at low opacity follows any theme. */
export const SUBTLE = "color-mix(in srgb, currentColor 10%, transparent)"

/** Colour of a group. */
export function groupColor(group: CategoryGroup): string {
  return GROUP_COLORS[group]
}

/** Colour of error lines; readable on light and dark themes. */
export const ERROR_COLOR = "#dc2626"

/** Colour of a segment. */
export function segmentColor(id: CategoryID): string {
  return COLORS[id]
}
