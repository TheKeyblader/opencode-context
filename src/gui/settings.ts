import { Schema } from "effect"
import { defaultSettings } from "../core/settings"

/**
 * What is stored. Fields are loose strings and optional on purpose: a value written by another version must still
 * load, and `resolveSettings` (src/core/settings.ts) brings it to the current shape on every read.
 */
export const SettingsSchema = Schema.Struct({
  cards: Schema.optional(
    Schema.Array(
      Schema.Struct({
        id: Schema.String,
        shown: Schema.optional(Schema.Boolean),
        open: Schema.optional(Schema.String),
      }),
    ),
  ),
  timeline: Schema.optional(
    Schema.Struct({ mode: Schema.optional(Schema.String), unit: Schema.optional(Schema.String) }),
  ),
  indicator: Schema.optional(Schema.Boolean),
})

/** Id of the settings page: its tab value and the argument of `ctx.layout.settings`. */
export const SETTINGS_PAGE = "context-insights"

/** The value of the settings store. */
export type StoredSettings = typeof SettingsSchema.Type

/** The stored value on first use. */
export const initialSettings: StoredSettings = defaultSettings()
