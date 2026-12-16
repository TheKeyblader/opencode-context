import { Plugin } from "@opencode/plugin"
import { ContextInsights } from "./rpc"
import pkg from "../package.json" with { type: "json" }

/**
 * Server part of the plugin. Everything the plugin shows is read by the GUI from the server's own data, so this part
 * only gives the plugin its id, `context-insights` (which keys its panels and stored settings), and answers `status`
 * so a client can tell which version is loaded.
 */
export default Plugin.define({
  id: "context-insights",
  async setup(ctx) {
    const registration = await ctx.rpc.register(ContextInsights, {
      status: async () => ({ version: pkg.version }),
    })
    return () => registration.dispose()
  },
})
