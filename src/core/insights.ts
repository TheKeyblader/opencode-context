const pad = (n: number) => String(n).padStart(2, "0")

/** Local calendar date of a time as `YYYY-MM-DD`; locale independent. */
export function localDate(time: number): string {
  const date = new Date(time)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Local midnight `offset` days from the day of `time` (negative for earlier days); correct across DST changes. */
function dayStart(time: number, offset = 0): number {
  const date = new Date(time)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset).getTime()
}

/** Local midnight of the day `time` falls on. */
export const startOfDay = (time: number): number => dayStart(time)

/** One local day: `from` is its midnight, `to` its last millisecond. */
export interface DayRange {
  from: number
  to: number
}

/** The last `days` local days up to and including the one of `now`, oldest first. */
export function dayRanges(now: number, days: number): DayRange[] {
  return Array.from({ length: days }, (_, i) => {
    const offset = i - (days - 1)
    return { from: dayStart(now, offset), to: dayStart(now, offset + 1) - 1 }
  })
}

/** The fields of a session that {@link topSessions} reads. */
export interface SessionCostInput {
  id: string
  parentID?: string
  title?: string
  /** The session's own cost, not its sub-agents'. */
  cost: number
  time: { created: number; updated: number }
}

/** A root session with the cost of everything below it. */
export interface TopSession {
  id: string
  title: string
  /** Lifetime cost: own cost plus that of every descendant found in the list, whenever it was spent. */
  cost: number
  /** Sessions in the group, the root included. */
  sessions: number
  /** The latest `updated` of the root and its descendants. */
  updated: number
}

/**
 * Groups sessions under their root, following `parentID` through the list, and ranks the groups by total cost.
 *
 * The cost is each session's lifetime `cost`, which is not split by day, so a group kept for a range shows everything
 * it ever cost. A group is kept when its latest `updated` (root or any descendant) is at or after `from`, so a root
 * whose sub-agents ran in the range counts. A session whose parent is not in the list (for example a child whose root
 * is older than the pages read) is shown as a group of its own. A parent cycle is one group whose root is the lowest
 * id of the cycle, and so is any session whose chain leads into a cycle. At most `limit` groups are returned, most
 * expensive first.
 */
export function topSessions(infos: ReadonlyArray<SessionCostInput>, from: number, limit: number): TopSession[] {
  const byID = new Map(infos.map((info) => [info.id, info]))
  const rootOf = (info: SessionCostInput) => {
    const seen = new Set<string>()
    let current = info
    while (current.parentID !== undefined && byID.has(current.parentID) && !seen.has(current.id)) {
      seen.add(current.id)
      current = byID.get(current.parentID)!
    }
    if (!seen.has(current.id)) return current
    // The chain looped back to `current`. Sessions that merely lead into the cycle are not part of it, so the root is
    // the lowest id among the members walked from `current` around the loop, not among everything seen.
    const members = [current.id]
    for (let next = byID.get(current.parentID!)!; next.id !== current.id; next = byID.get(next.parentID!)!) {
      members.push(next.id)
    }
    return byID.get(members.sort()[0]!)!
  }
  const groups = new Map<string, TopSession>()
  for (const info of infos) {
    const root = rootOf(info)
    const group = groups.get(root.id) ?? { id: root.id, title: root.title ?? "", cost: 0, sessions: 0, updated: 0 }
    group.cost += info.cost
    group.sessions++
    group.updated = Math.max(group.updated, info.time.updated)
    groups.set(root.id, group)
  }
  return [...groups.values()]
    .filter((group) => group.updated >= from)
    .sort((a, b) => b.cost - a.cost || b.updated - a.updated)
    .slice(0, limit)
}

/** One square of the activity heatmap. */
export interface HeatCell {
  /** Local date, `YYYY-MM-DD`. */
  date: string
  steps: number
  /** 0 for no activity, 1 to 4 by quantiles of the days that have some. */
  level: 0 | 1 | 2 | 3 | 4
  /** The day is in the grid only to complete its week, not part of the range. */
  outside: boolean
}

const quantile = (sorted: number[], q: number) => sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)]!

/**
 * Lays daily step counts out as weeks (Monday to Sunday) from the week of `from` to the week of `to`. Levels 1 to 4
 * split the days that have steps at their quartiles, so a few huge days do not flatten everything else to level 1.
 */
export function heatmapWeeks(
  activity: ReadonlyArray<{ date: string; steps: number }>,
  from: number,
  to: number,
): HeatCell[][] {
  const steps = new Map(activity.map((entry) => [entry.date, entry.steps]))
  const first = startOfDay(from)
  const last = startOfDay(to)
  const monday = (time: number) => dayStart(time, -((new Date(time).getDay() + 6) % 7))

  const days: Array<{ date: string; steps: number; outside: boolean }> = []
  for (let day = monday(first); day <= dayStart(monday(last), 6); day = dayStart(day, 1)) {
    const date = localDate(day)
    days.push({
      date,
      steps: day < first || day > last ? 0 : (steps.get(date) ?? 0),
      outside: day < first || day > last,
    })
  }
  const active = days
    .map((d) => d.steps)
    .filter((n) => n > 0)
    .sort((a, b) => a - b)
  const level = (n: number): HeatCell["level"] => {
    if (n <= 0) return 0
    if (n <= quantile(active, 0.25)) return 1
    if (n <= quantile(active, 0.5)) return 2
    if (n <= quantile(active, 0.75)) return 3
    return 4
  }
  const cells = days.map((d): HeatCell => ({ ...d, level: level(d.steps) }))
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7))
}
