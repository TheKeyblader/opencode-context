import { For, Show, type JSX } from "solid-js"
import type { SessionContextUsageInfo } from "@opencode/client"
import type { Context } from "@opencode/plugin/gui"
import { segments, type CategoryGroup } from "../../core/categories"
import { formatPercent, formatTokens } from "../../core/format"
import { StackedBar } from "../charts/StackedBar"
import { ERROR_COLOR, segmentColor } from "../charts/palette"
import { Card } from "./Card"

const GROUPS: ReadonlyArray<CategoryGroup> = ["setup", "conversation", "tools"]

/**
 * Where the window goes: a stacked bar of the buckets against the window limit, and a legend by group.
 * `usage` is undefined while loading; `error` is the failure of the last request, if any.
 */
export function CurrentContextCard(props: {
  readonly ctx: Context
  readonly usage: SessionContextUsageInfo | undefined
  readonly loading: boolean
  readonly error: unknown
  readonly onRefresh: () => void
}): JSX.Element {
  const t = (key: string) => props.ctx.t(key)
  const ui = props.ctx.ui
  const all = () => segments(props.usage?.buckets ?? [])
  const total = () => all().reduce((sum, segment) => sum + segment.tokens, 0)

  return (
    <Card
      title={t("card.current")}
      actions={
        <ui.Tooltip value={t("action.refresh")}>
          <ui.IconButton
            icon="outline-rotate-clockwise"
            label={t("action.refresh")}
            size="small"
            busy={props.loading && props.usage !== undefined}
            onClick={props.onRefresh}
          />
        </ui.Tooltip>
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
            <div style={{ "font-size": "12px", "font-variant-numeric": "tabular-nums" }}>
              {formatTokens(usage().window.measured)} / {formatTokens(usage().window.limit)} (
              {formatPercent(usage().window.limit > 0 ? usage().window.measured / usage().window.limit : 0)})
            </div>
            <StackedBar
              segments={all()}
              limit={usage().window.limit}
              marker={usage().window.compactionTrigger}
              markerLabel={t("current.trigger")}
              title={t}
            />
            <Show when={usage().window.compactionTrigger}>
              {(trigger) => (
                <div style={{ "font-size": "11px", opacity: 0.7 }}>
                  {t("current.trigger")}: {formatTokens(trigger())}
                </div>
              )}
            </Show>
            <div style={{ "font-size": "11px", opacity: 0.7 }}>
              {t("current.breakdown")}: {formatTokens(total())} ({t("current.estimated")})
            </div>
            <For each={GROUPS}>
              {(group) => (
                <Show when={all().some((segment) => segment.group === group)}>
                  <div style={{ display: "flex", "flex-direction": "column", gap: "2px" }}>
                    <div style={{ "font-size": "11px", "font-weight": "600", opacity: 0.7 }}>{t(`group.${group}`)}</div>
                    <For each={all().filter((segment) => segment.group === group)}>
                      {(segment) => (
                        <div style={{ display: "flex", "align-items": "center", gap: "6px", "font-size": "12px" }}>
                          <span
                            style={{
                              width: "10px",
                              height: "10px",
                              "border-radius": "2px",
                              background: segmentColor(segment.id),
                              "flex-shrink": 0,
                            }}
                          />
                          <span style={{ flex: 1 }}>{t(segment.label)}</span>
                          <span style={{ "font-variant-numeric": "tabular-nums" }}>
                            {formatTokens(segment.tokens)} · {formatPercent(segment.tokens / total())}
                          </span>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              )}
            </For>
          </>
        )}
      </Show>
    </Card>
  )
}
