import { Command, Panel, Plugin, Slot, type PanelTab } from "@opencode/plugin/gui"
import { definition } from "./gui/definition"
import { HeaderIndicator } from "./gui/indicator/HeaderIndicator"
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
