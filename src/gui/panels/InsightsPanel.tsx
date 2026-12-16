import { createMemo, createSignal, Show, type JSX } from "solid-js"
import type { SessionCostInput } from "../../core/insights"
import { createLatest, type Context, type PanelProps } from "@opencode/plugin/gui"
import { dayRanges, startOfDay, topSessions } from "../../core/insights"
import { Card } from "../cards/Card"
import { Segmented } from "../cards/Segmented"
import { Async } from "../insights/Async"
import { DailyCost, TopSessions } from "../insights/CostSections"
import { Heatmap } from "../insights/Heatmap"
import { Kpis, Models, Tools } from "../insights/StatsSections"

type Range = "7d" | "30d" | "all"
const DAYS = { "7d": 7, "30d": 30 } as const
/** Most sessions read for the ranking, and per request. */
const SESSION_CAP = 1000
const PAGE = 100

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

/** Start of the range (local midnight of its first day), or undefined for all time. */
const rangeStart = (range: Range, now: number) => (range === "all" ? undefined : dayRanges(now, DAYS[range])[0]!.from)

/** Local midnight of a `YYYY-MM-DD` date. */
const parseDate = (date: string) => {
  const [y, m, d] = date.split("-").map(Number)
  return new Date(y!, m! - 1, d).getTime()
}

/**
 * Usage across sessions: totals, a daily activity heatmap, cost per day, models, tools and the most expensive
 * sessions. Shows session titles (the ranking), model and tool ids and numbers, never messages or prompts.
 */
export function InsightsPanel(props: { readonly ctx: Context; readonly panel: PanelProps }): JSX.Element {
  const ctx = props.ctx
  const t = (key: string) => ctx.t(key)
  const stats = () => ctx.client.experimental.session.stats
  const [range, setRange] = createSignal<Range>("7d")
  const [refreshes, setRefreshes] = createSignal(0)
  // One object per range and refresh, holding the one clock reading all fetches use, so the heatmap, the daily costs
  // and the ranking agree on what "today" is even when midnight passes between them.
  const key = createMemo(() => ({ range: range(), now: Date.now(), tag: `${range()}|${refreshes()}` }), undefined, {
    equals: (a, b) => a.tag === b.tag,
  })

  const totals = createLatest(key, async (k, signal) => {
    const now = k.now
    const from = rangeStart(k.range, now)
    const data = await stats()(
      { from, to: from === undefined ? undefined : now, timezone, tools: "detail" },
      { signal },
    )
    return {
      range: k.range,
      from: from ?? Math.min(now, ...data.activity.map((a) => parseDate(a.date))),
      to: now,
      data,
    }
  })
  // The cost of each of the last seven days takes one small request per day: `stats` has no per-day cost.
  const daily = createLatest(
    () => (key().range === "7d" ? key() : undefined),
    async (k, signal) => {
      const days = await Promise.all(
        dayRanges(k.now, 7).map(async (day) => ({
          from: day.from,
          cost: (await stats()({ from: day.from, to: day.to, timezone, tools: "none" }, { signal })).cost,
        })),
      )
      return { range: k.range, days }
    },
  )
  // Sessions come newest first; stop once they are older than the range, or at the cap.
  const top = createLatest(key, async (k, signal) => {
    const from = rangeStart(k.range, k.now)
    const infos: SessionCostInput[] = []
    let cursor: string | undefined
    let capped = false
    for (;;) {
      const page = await ctx.client.session.list({ order: "desc", limit: PAGE, cursor }, { signal })
      infos.push(...page.data)
      const next = page.cursor.next
      if (!next || page.data.length === 0) break
      if (from !== undefined && page.data[page.data.length - 1]!.time.updated < from) break
      if (infos.length >= SESSION_CAP) {
        capped = true
        break
      }
      cursor = next
    }
    return { range: k.range, capped, sessions: topSessions(infos, from ?? 0, 10) }
  })
  // `latest` outlives a change of range; ignore a result that belongs to another one.
  const current = <T extends { range: Range }>(result: T | undefined) =>
    result?.range === range() ? result : undefined
  const open = (id: string) => ctx.tabs.open({ server: props.panel.session.server.id, id }, { focus: true })

  return (
    <div
      style={{
        height: "100%",
        "overflow-y": "auto",
        "box-sizing": "border-box",
        padding: "12px",
        display: "flex",
        "flex-direction": "column",
        gap: "12px",
      }}
    >
      <div style={{ display: "flex", "align-items": "center", "justify-content": "space-between" }}>
        <Segmented
          value={range()}
          onChange={setRange}
          options={(["7d", "30d", "all"] as const).map((value) => ({ value, label: t(`insights.range.${value}`) }))}
        />
        <ctx.ui.Tooltip value={t("action.refresh")}>
          <ctx.ui.IconButton
            icon="outline-rotate-clockwise"
            label={t("action.refresh")}
            size="small"
            busy={totals.loading && totals.latest !== undefined}
            onClick={() => setRefreshes((n) => n + 1)}
          />
        </ctx.ui.Tooltip>
      </div>
      <Card title={t("card.totals")}>
        <Async ctx={ctx} value={current(totals.latest)} loading={totals.loading} error={totals.error}>
          {(result) => <Kpis ctx={ctx} stats={result.data} />}
        </Async>
      </Card>
      <Card title={t("card.heatmap")}>
        <Async ctx={ctx} value={current(totals.latest)} loading={totals.loading} error={totals.error}>
          {(result) => (
            <Show
              when={result.data.activity.length > 0}
              fallback={<div style={{ "font-size": "12px", opacity: 0.7 }}>{t("insights.none")}</div>}
            >
              <Heatmap ctx={ctx} activity={result.data.activity} from={startOfDay(result.from)} to={result.to} />
            </Show>
          )}
        </Async>
      </Card>
      <Show when={range() === "7d"}>
        <Card title={t("card.dailyCost")}>
          <Async ctx={ctx} value={current(daily.latest)} loading={daily.loading} error={daily.error}>
            {(result) => <DailyCost days={result.days} />}
          </Async>
        </Card>
      </Show>
      <Card title={t("card.models")}>
        <Async ctx={ctx} value={current(totals.latest)} loading={totals.loading} error={totals.error}>
          {(result) => <Models ctx={ctx} stats={result.data} />}
        </Async>
      </Card>
      <Card title={t("card.tools")}>
        <Async ctx={ctx} value={current(totals.latest)} loading={totals.loading} error={totals.error}>
          {(result) => <Tools ctx={ctx} stats={result.data} />}
        </Async>
      </Card>
      <Card title={t("card.topSessions")}>
        <Async ctx={ctx} value={current(top.latest)} loading={top.loading} error={top.error}>
          {(result) => (
            <TopSessions
              ctx={ctx}
              sessions={result.sessions}
              cap={result.capped ? SESSION_CAP : undefined}
              open={open}
            />
          )}
        </Async>
      </Card>
    </div>
  )
}
