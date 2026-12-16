import { createMemo, createSignal, For, Show, type JSX } from "solid-js"
import type { SessionMessageInfo } from "@opencode/client"
import type { Context } from "@opencode/plugin/gui"
import { commandActivity, type CommandRun, type RunStatus } from "../../core/commands"
import { formatClock, formatSeconds } from "../../core/format"
import { ERROR_COLOR, SUBTLE, TIMELINE_COLORS } from "../charts/palette"
import { Card } from "./Card"
import { Segmented } from "./Segmented"

type Filter = "all" | "failed"

/** Rows shown before "Show all". */
const PROGRAMS = 8
const RUNS = 20

const muted: JSX.CSSProperties = { "font-size": "11px", opacity: 0.6, "font-variant-numeric": "tabular-nums" }
const row: JSX.CSSProperties = { display: "flex", "align-items": "center", gap: "6px", "font-size": "12px" }
const linkButton: JSX.CSSProperties = {
  "align-self": "flex-start",
  border: "none",
  background: "transparent",
  color: "inherit",
  font: "inherit",
  "font-size": "11px",
  opacity: 0.8,
  cursor: "pointer",
  "text-decoration": "underline",
}

const STATUS_COLOR: Record<RunStatus, string> = {
  ok: TIMELINE_COLORS.down,
  failed: ERROR_COLOR,
  timeout: ERROR_COLOR,
  killed: ERROR_COLOR,
  running: TIMELINE_COLORS.model,
}

const isFailure = (run: CommandRun) => run.status === "failed" || run.status === "timeout" || run.status === "killed"

/**
 * The shell commands of the session: a summary by program and the recent runs. Only program names, statuses, exit
 * codes and durations are shown, never command lines, arguments, working directories or output.
 */
export function CommandsCard(props: {
  readonly ctx: Context
  readonly messages: ReadonlyArray<SessionMessageInfo>
  /** Whether the card starts open; the setting decides. */
  readonly defaultOpen?: boolean
}): JSX.Element {
  const t = (key: string, params?: Record<string, string | number>) => props.ctx.t(key, params)
  const [filter, setFilter] = createSignal<Filter>("all")
  const [allPrograms, setAllPrograms] = createSignal(false)
  const [allRuns, setAllRuns] = createSignal(false)
  const activity = createMemo(() => commandActivity(props.messages))
  const programs = () =>
    filter() === "failed" ? activity().programs.filter((p) => p.failures > 0) : activity().programs
  const runs = () => (filter() === "failed" ? activity().runs.filter(isFailure) : activity().runs)
  const seconds = (ms: number | undefined) =>
    ms === undefined ? "–" : t("commands.seconds", { seconds: formatSeconds(ms) })

  return (
    <Card
      title={t("card.commandsCount", { count: activity().runs.length })}
      collapsible
      defaultOpen={props.defaultOpen ?? false}
    >
      <Segmented
        value={filter()}
        onChange={setFilter}
        options={(["all", "failed"] as const).map((value) => ({ value, label: t(`commands.filter.${value}`) }))}
      />
      <Show
        when={runs().length > 0}
        fallback={
          <div style={{ "font-size": "12px", opacity: 0.7 }}>
            {t(filter() === "failed" && activity().runs.length > 0 ? "commands.noFailures" : "commands.empty")}
          </div>
        }
      >
        <For each={allPrograms() ? programs() : programs().slice(0, PROGRAMS)}>
          {(program) => (
            <div style={row}>
              <span style={{ flex: 1, "min-width": 0, overflow: "hidden", "text-overflow": "ellipsis" }}>
                {program.program}
              </span>
              <span style={muted}>{props.ctx.plural("commands.runs", program.runs)}</span>
              <Show when={program.failures > 0}>
                <span style={{ ...muted, opacity: 1, color: ERROR_COLOR }}>
                  {props.ctx.plural("commands.failures", program.failures)}
                </span>
              </Show>
              <span style={muted} title={t("commands.durations")}>
                {seconds(program.totalMs)} · {seconds(program.medianMs)}
              </span>
            </div>
          )}
        </For>
        <Show when={programs().length > PROGRAMS}>
          <button type="button" onClick={() => setAllPrograms(!allPrograms())} style={linkButton}>
            {allPrograms() ? t("events.less") : t("events.all", { count: programs().length })}
          </button>
        </Show>
        <div style={{ ...muted, "margin-top": "4px", "text-transform": "uppercase" }}>{t("commands.recent")}</div>
        <For each={allRuns() ? runs() : runs().slice(0, RUNS)}>
          {(run) => (
            <div style={row}>
              <span
                title={t(`commands.status.${run.status}`)}
                style={{ width: "8px", height: "8px", "border-radius": "50%", background: STATUS_COLOR[run.status] }}
              />
              <span style={{ flex: 1, "min-width": 0, overflow: "hidden", "text-overflow": "ellipsis" }}>
                {run.program}
              </span>
              <Show when={run.source === "user"}>
                <span style={{ ...muted, opacity: 0.9, background: SUBTLE, "border-radius": "4px", padding: "0 4px" }}>
                  {t("commands.user")}
                </span>
              </Show>
              <Show when={run.truncated}>
                <span style={muted} title={t("commands.truncatedHint")}>
                  {t("commands.truncated")}
                </span>
              </Show>
              <Show when={run.status === "timeout" || run.status === "killed"}>
                <span style={muted}>{t(`commands.status.${run.status}`)}</span>
              </Show>
              <Show when={run.exit !== undefined && run.exit !== 0}>
                <span style={{ ...muted, color: ERROR_COLOR }}>{t("commands.exit", { code: run.exit! })}</span>
              </Show>
              <Show when={run.durationMs !== undefined}>
                <span style={muted}>{seconds(run.durationMs)}</span>
              </Show>
              <span style={muted}>{formatClock(run.time)}</span>
            </div>
          )}
        </For>
        <Show when={runs().length > RUNS}>
          <button type="button" onClick={() => setAllRuns(!allRuns())} style={linkButton}>
            {allRuns() ? t("events.less") : t("events.all", { count: runs().length })}
          </button>
        </Show>
      </Show>
    </Card>
  )
}
