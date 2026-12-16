import { createMemo, For, Show, type JSX } from "solid-js"
import type { SessionContextUsageInfo } from "@opencode/client"
import type { Context } from "@opencode/plugin/gui"
import { groupTotals, GROUPS, segments } from "../../core/categories"
import { formatPercent, formatTokens } from "../../core/format"
import { Bar } from "../charts/Bar"
import { ERROR_COLOR, groupColor, segmentColor, SUBTLE } from "../charts/palette"
import { Card } from "./Card"

const muted: JSX.CSSProperties = { "font-size": "11px", opacity: 0.7 }
const figures: JSX.CSSProperties = { "font-variant-numeric": "tabular-nums", "white-space": "nowrap" }

function Swatch(props: { readonly color: string }): JSX.Element {
  return (
    <span
      style={{
        width: "10px",
        height: "10px",
        "border-radius": "2px",
        background: props.color,
        "flex-shrink": 0,
      }}
    />
  )
}

/**
 * Where the window goes: the window percentage, a stacked bar of the buckets against the window limit, and a legend by
 * group. `usage` is undefined while loading; `error` is the failure of the last request, if any.
 */
export function CurrentContextCard(props: {
  readonly ctx: Context
  readonly usage: SessionContextUsageInfo | undefined
  readonly loading: boolean
  readonly error: unknown
  readonly onRefresh: () => void
  readonly onBrowse: () => void
  readonly onInsights: () => void
}): JSX.Element {
  const t = (key: string) => props.ctx.t(key)
  const ui = props.ctx.ui
  const all = createMemo(() => segments(props.usage?.buckets ?? []))
  const groups = createMemo(() => groupTotals(all()))
  const total = () => all().reduce((sum, segment) => sum + segment.tokens, 0)

  return (
    <Card
      title={t("card.current")}
      actions={
        <span style={{ display: "inline-flex" }}>
          <ui.Tooltip value={t("browser.open")}>
            <ui.IconButton icon="magnifying-glass" label={t("browser.open")} size="small" onClick={props.onBrowse} />
          </ui.Tooltip>
          <ui.Tooltip value={t("insights.open")}>
            <ui.IconButton icon="window-analytics" label={t("insights.open")} size="small" onClick={props.onInsights} />
          </ui.Tooltip>
          <ui.Tooltip value={t("action.refresh")}>
            <ui.IconButton
              icon="outline-rotate-clockwise"
              label={t("action.refresh")}
              size="small"
              busy={props.loading && props.usage !== undefined}
              onClick={props.onRefresh}
            />
          </ui.Tooltip>
        </span>
      }
    >
      <Show when={props.error !== undefined}>
        <div style={{ "font-size": "12px", color: ERROR_COLOR }}>{t("current.error")}</div>
      </Show>
      <Show
        when={props.usage}
        fallback={
          <Show when={props.loading}>
            <ui.Loader size="large" />
          </Show>
        }
      >
        {(usage) => (
          <>
            <div>
              <div style={{ "font-size": "24px", "font-weight": "600", "line-height": 1.2, ...figures }}>
                {formatPercent(usage().window.limit > 0 ? usage().window.measured / usage().window.limit : 0)}
              </div>
              <div style={{ "font-size": "12px", opacity: 0.7, ...figures }}>
                {formatTokens(usage().window.measured)} / {formatTokens(usage().window.limit)} {t("current.tokens")}
              </div>
            </div>
            <Bar
              items={all().map((segment) => ({
                color: segmentColor(segment.id),
                tokens: segment.tokens,
                title: `${t(segment.label)}: ${formatTokens(segment.tokens)}`,
              }))}
              limit={usage().window.limit}
              marker={usage().window.compactionTrigger}
              markerTitle={`${t("current.trigger")}: ${formatTokens(usage().window.compactionTrigger ?? 0)}`}
            />
            <Show when={usage().window.compactionTrigger}>
              {(trigger) => (
                <div style={muted}>
                  {t("current.trigger")}: {formatTokens(trigger())}
                </div>
              )}
            </Show>
            <div style={muted}>
              {t("current.breakdown")}: {formatTokens(total())} ({t("current.estimated")})
            </div>
            {/* One column per group when the panel is wide enough, stacked when it is narrow. */}
            <div
              style={{
                display: "grid",
                "grid-template-columns": "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "12px 20px",
                "align-items": "start",
                "margin-top": "6px",
              }}
            >
              <For each={GROUPS}>
                {(group) => (
                  <Show when={groups().find((entry) => entry.group === group)}>
                    {(entry) => (
                      <div style={{ display: "flex", "flex-direction": "column", gap: "6px", "min-width": 0 }}>
                        <div
                          style={{
                            display: "flex",
                            "align-items": "center",
                            gap: "6px",
                            "font-size": "12px",
                            "font-weight": "600",
                          }}
                        >
                          <Swatch color={groupColor(group)} />
                          <span style={{ flex: 1 }}>{t(`group.${group}`)}</span>
                          <span style={figures}>
                            {formatTokens(entry().tokens)} · {formatPercent(entry().share)}
                          </span>
                        </div>
                        <For each={all().filter((segment) => segment.group === group)}>
                          {(segment) => (
                            <div style={{ display: "flex", "flex-direction": "column", gap: "3px" }}>
                              <div
                                style={{ display: "flex", "align-items": "center", gap: "6px", "font-size": "12px" }}
                              >
                                <Swatch color={segmentColor(segment.id)} />
                                <span style={{ flex: 1 }}>{t(segment.label)}</span>
                                <span style={figures}>
                                  {formatTokens(segment.tokens)} · {formatPercent(segment.tokens / total())}
                                </span>
                              </div>
                              <div style={{ height: "3px", "border-radius": "2px", background: SUBTLE }}>
                                <div
                                  style={{
                                    height: "100%",
                                    width: `${(segment.tokens / total()) * 100}%`,
                                    "border-radius": "2px",
                                    background: segmentColor(segment.id),
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </For>
                      </div>
                    )}
                  </Show>
                )}
              </For>
            </div>
          </>
        )}
      </Show>
    </Card>
  )
}
