import { Plugin } from "@opencode/plugin/gui"

/** GUI declarations of the plugin: translations only, for now. */
export const definition = Plugin.define({
  i18n: {
    en: {
      "context.title": "Context",
      "context.command": "Show context insights",
      "context.rpc": "Server part",
      "context.session": "Session data",
      "context.record": "Record probe",
      "context.usage": "Context usage (OpenCode)",
      "context.refresh": "Refresh",
    },
    fr: {
      "context.title": "Contexte",
      "context.command": "Afficher le contexte",
      "context.rpc": "Partie serveur",
      "context.session": "Données de la session",
      "context.record": "Enregistrer la sonde",
      "context.usage": "Usage du contexte (OpenCode)",
      "context.refresh": "Actualiser",
    },
  },
})
