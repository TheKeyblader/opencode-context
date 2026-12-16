import { Rpc } from "@opencode/plugin/rpc"

/**
 * RPC contract of the plugin's server part.
 *
 * - `status`: the version of the plugin the server loaded.
 */
export const ContextInsights = Rpc.define({
  id: "context-insights",
  methods: {
    status: {
      input: { type: "object", additionalProperties: false },
      output: {
        type: "object",
        properties: { version: { type: "string" } },
        required: ["version"],
        additionalProperties: false,
      },
    },
  },
  events: {},
})
