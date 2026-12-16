/** The cards of the Context panel, in their default order. */
export const CARD_IDS = ["current", "timeline", "events", "files", "commands", "fleet", "tokens", "stats"] as const

/** Id of a Context panel card. */
export type CardID = (typeof CARD_IDS)[number]

/** Whether a card starts open: `auto` (fleet only) opens it when the session has sub-agents. */
export type StartOpen = "auto" | "open" | "closed"

/** Cards that can be folded, so only these have a "start open" setting. */
export const COLLAPSIBLE: ReadonlySet<string> = new Set<CardID>(["events", "files", "commands", "fleet"])

/** One card as the user arranged it. */
export interface CardSetting {
  id: string
  shown: boolean
  open: StartOpen
}

/** Timeline defaults. */
export interface TimelineSetting {
  mode: "total" | "delta"
  unit: "step" | "turn"
}

/** Everything the settings page controls. */
export interface Settings {
  cards: CardSetting[]
  timeline: TimelineSetting
  indicator: boolean
}

const DEFAULT_OPEN: Record<CardID, StartOpen> = {
  current: "open",
  timeline: "open",
  events: "closed",
  files: "closed",
  commands: "closed",
  fleet: "auto",
  tokens: "open",
  stats: "open",
}

/** The cards in their default order, all shown, with today's open or closed defaults. */
export function defaultCards(): CardSetting[] {
  return CARD_IDS.map((id) => ({ id, shown: true, open: DEFAULT_OPEN[id] }))
}

/** The defaults of every setting. */
export function defaultSettings(): Settings {
  return { cards: defaultCards(), timeline: { mode: "total", unit: "step" }, indicator: true }
}

const isCardID = (id: string): id is CardID => (CARD_IDS as ReadonlyArray<string>).includes(id)

/**
 * Brings stored cards to the current shape: ids this version does not know are dropped (and repeated ones kept once),
 * cards it adds come last with their defaults, and a missing or invalid field takes its default (`auto` is only valid
 * for fleet). The stored order is kept.
 */
export function normaliseCards(
  stored: ReadonlyArray<{ id: string; shown?: unknown; open?: unknown }> | undefined,
): CardSetting[] {
  const result: CardSetting[] = []
  for (const card of stored ?? []) {
    if (!isCardID(card.id) || result.some((existing) => existing.id === card.id)) continue
    const allowed: ReadonlyArray<unknown> = card.id === "fleet" ? ["auto", "open", "closed"] : ["open", "closed"]
    result.push({
      id: card.id,
      shown: typeof card.shown === "boolean" ? card.shown : true,
      open: allowed.includes(card.open) ? (card.open as StartOpen) : DEFAULT_OPEN[card.id],
    })
  }
  return [...result, ...defaultCards().filter((card) => !result.some((existing) => existing.id === card.id))]
}

/** Fills a stored value, possibly from an older version or partly invalid, with defaults. */
export function resolveSettings(
  stored:
    | {
        cards?: ReadonlyArray<{ id: string; shown?: unknown; open?: unknown }>
        timeline?: { mode?: unknown; unit?: unknown }
        indicator?: unknown
      }
    | undefined,
): Settings {
  const defaults = defaultSettings()
  return {
    cards: normaliseCards(stored?.cards),
    timeline: {
      mode:
        stored?.timeline?.mode === "delta" || stored?.timeline?.mode === "total"
          ? stored.timeline.mode
          : defaults.timeline.mode,
      unit:
        stored?.timeline?.unit === "turn" || stored?.timeline?.unit === "step"
          ? stored.timeline.unit
          : defaults.timeline.unit,
    },
    indicator: typeof stored?.indicator === "boolean" ? stored.indicator : defaults.indicator,
  }
}

/** Moves a card one place up (`-1`) or down (`1`); a move past either end changes nothing. Returns a new list. */
export function moveCard(cards: ReadonlyArray<CardSetting>, id: string, step: -1 | 1): CardSetting[] {
  const result = [...cards]
  const from = result.findIndex((card) => card.id === id)
  const to = from + step
  if (from < 0 || to < 0 || to >= result.length) return result
  ;[result[from], result[to]] = [result[to]!, result[from]!]
  return result
}
