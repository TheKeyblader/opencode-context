import { createMemo, For, Show, type JSX } from "solid-js"
import type { Context, Persisted } from "@opencode/plugin/gui"
import { CARD_IDS, COLLAPSIBLE, moveCard, resolveSettings, type CardSetting, type StartOpen } from "../../core/settings"
import type { StoredSettings } from "../settings"

/** Searchable entries of the page: one per setting group and one per card. */
export function settingsEntries(ctx: Context) {
  return [
    ...CARD_IDS.map((id) => ({
      id: `card-${id}`,
      title: ctx.t(`settings.card.${id}`),
      keywords: "card panel order show hide",
    })),
    { id: "timeline-mode", title: ctx.t("settings.timelineMode"), keywords: "timeline total delta" },
    { id: "timeline-unit", title: ctx.t("settings.timelineUnit"), keywords: "timeline step turn" },
    { id: "indicator", title: ctx.t("settings.indicator"), keywords: "header indicator ring" },
  ]
}

/**
 * The settings page: which cards the Context panel shows, in which order and whether they start open, the timeline's
 * starting mode and unit, and the header indicator. Every change is stored at once and the panel follows live.
 */
export function SettingsView(props: {
  readonly ctx: Context
  readonly prefs: Persisted<StoredSettings, StoredSettings>
}): JSX.Element {
  const ctx = props.ctx
  const ui = ctx.ui
  const t = (key: string) => ctx.t(key)
  const settings = createMemo(() => resolveSettings(props.prefs.value))
  // Always write the whole resolved value, so what the user did not touch is stored in the current shape.
  const save = (change: Partial<ReturnType<typeof settings>>) => props.prefs.set({ ...settings(), ...change })
  const setCard = (id: string, change: Partial<CardSetting>) =>
    save({ cards: settings().cards.map((card) => (card.id === id ? { ...card, ...change } : card)) })
  const startOptions = (id: string) =>
    (id === "fleet" ? (["auto", "open", "closed"] as const) : (["open", "closed"] as const)).map((value) => ({
      value,
      label: t(`settings.start.${value}`),
    }))

  const Move = (move: { readonly id: string; readonly step: -1 | 1; readonly disabled: boolean }) => (
    // The app has a down chevron but no up one, so the up button turns the same icon over.
    <span style={{ display: "inline-flex", transform: move.step === -1 ? "rotate(180deg)" : undefined }}>
      <ui.IconButton
        icon="chevron-down"
        label={t(move.step === -1 ? "settings.moveUp" : "settings.moveDown")}
        size="small"
        disabled={move.disabled}
        onClick={() => save({ cards: moveCard(settings().cards, move.id, move.step) })}
      />
    </span>
  )

  return (
    <ui.SettingsLayout title={t("settings.title")} description={t("settings.description")}>
      <ui.SettingsSection title={t("settings.panel")}>
        <For each={settings().cards}>
          {(card, index) => (
            <ui.SettingsRow id={`card-${card.id}`} title={t(`settings.card.${card.id}`)}>
              <div style={{ display: "flex", "align-items": "center", gap: "8px" }}>
                <Move id={card.id} step={-1} disabled={index() === 0} />
                <Move id={card.id} step={1} disabled={index() === settings().cards.length - 1} />
                <Show when={COLLAPSIBLE.has(card.id)}>
                  <ui.Select<StartOpen>
                    label={t("settings.startOpen")}
                    options={startOptions(card.id)}
                    value={card.open}
                    onChange={(open) => setCard(card.id, { open })}
                  />
                </Show>
                <ui.Switch
                  label={t("settings.shown")}
                  hideLabel
                  checked={card.shown}
                  onChange={(shown) => setCard(card.id, { shown })}
                />
              </div>
            </ui.SettingsRow>
          )}
        </For>
      </ui.SettingsSection>
      <ui.SettingsSection title={t("settings.timeline")}>
        <ui.SettingsRow id="timeline-mode" title={t("settings.timelineMode")}>
          <ui.Select
            label={t("settings.timelineMode")}
            options={(["total", "delta"] as const).map((value) => ({ value, label: t(`timeline.${value}`) }))}
            value={settings().timeline.mode}
            onChange={(mode) => save({ timeline: { ...settings().timeline, mode } })}
          />
        </ui.SettingsRow>
        <ui.SettingsRow id="timeline-unit" title={t("settings.timelineUnit")}>
          <ui.Select
            label={t("settings.timelineUnit")}
            options={(["step", "turn"] as const).map((value) => ({ value, label: t(`timeline.${value}`) }))}
            value={settings().timeline.unit}
            onChange={(unit) => save({ timeline: { ...settings().timeline, unit } })}
          />
        </ui.SettingsRow>
      </ui.SettingsSection>
      <ui.SettingsSection title={t("settings.header")}>
        <ui.SettingsRow id="indicator" title={t("settings.indicator")} description={t("settings.indicatorHint")}>
          <ui.Switch
            label={t("settings.indicator")}
            hideLabel
            checked={settings().indicator}
            onChange={(indicator) => save({ indicator })}
          />
        </ui.SettingsRow>
      </ui.SettingsSection>
    </ui.SettingsLayout>
  )
}
