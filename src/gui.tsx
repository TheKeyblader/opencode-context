import { Command, Panel, Plugin, Slot, type PanelTab } from "@opencode/plugin/gui"
import { definition } from "./gui/definition"
import { HeaderIndicator } from "./gui/indicator/HeaderIndicator"
import { BrowserPanel } from "./gui/panels/BrowserPanel"
import { InsightsPanel } from "./gui/panels/InsightsPanel"
import { ContextPanel } from "./gui/panels/ContextPanel"

/** GUI entry of the plugin: a side panel and the `/context` command that toggles it. */
export default Plugin.define({
  ...definition,
  setup(ctx) {
    const tab: PanelTab = {
      id: "context",
      get title() {
        return ctx.t("context.title")
      },
      closable: "compact",
      fallback: true,
    }

    ctx.add(Panel, {
      id: "context",
      region: "side",
      wide: true,
      list: (input) => (input.open.includes("context") ? [tab] : []),
      render: (props) => <ContextPanel ctx={ctx} panel={props} />,
    })

    const browserTab: PanelTab = {
      id: "browser",
      get title() {
        return ctx.t("browser.title")
      },
      closable: "compact",
    }

    ctx.add(Panel, {
      id: "browser",
      region: "side",
      wide: true,
      list: (input) => (input.open.includes("browser") ? [browserTab] : []),
      render: (props) => <BrowserPanel ctx={ctx} panel={props} />,
    })

    ctx.add(Command, (): Command => ({
      id: "browse",
      get title() {
        return ctx.t("browser.command")
      },
      get enabled() {
        return ctx.sessions.current() !== undefined
      },
      run: () => {
        const session = ctx.sessions.current()
        if (session) ctx.layout.toggle(`${ctx.id}:browser`, session)
      },
    }))

    const insightsTab: PanelTab = {
      id: "insights",
      get title() {
        return ctx.t("insights.title")
      },
      closable: "compact",
    }

    ctx.add(Panel, {
      id: "insights",
      region: "side",
      wide: true,
      list: (input) => (input.open.includes("insights") ? [insightsTab] : []),
      render: (props) => <InsightsPanel ctx={ctx} panel={props} />,
    })

    ctx.add(Command, (): Command => ({
      id: "insights",
      get title() {
        return ctx.t("insights.command")
      },
      get enabled() {
        return ctx.sessions.current() !== undefined
      },
      run: () => {
        const session = ctx.sessions.current()
        if (session) ctx.layout.toggle(`${ctx.id}:insights`, session)
      },
    }))

    ctx.add(Slot, {
      at: "session.header",
      order: 10,
      render: (input) => <HeaderIndicator ctx={ctx} input={input} />,
    })

    ctx.add(Command, (): Command => ({
      id: "open",
      get title() {
        return ctx.t("context.command")
      },
      slash: { name: "context" },
      get enabled() {
        return ctx.sessions.current() !== undefined
      },
      run: () => {
        const session = ctx.sessions.current()
        if (session) ctx.layout.toggle(`${ctx.id}:context`, session)
      },
    }))
  },
})
