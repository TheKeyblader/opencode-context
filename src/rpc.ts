import { Rpc } from "@opencode/plugin/rpc"

/**
 * RPC contract between the server part of the plugin and its GUI.
 *
 * - `status`: plugin version, whether diagnostic probing is on, and how many probe records were written since load.
 * - `recordProbe`: asks the server to write a shape the GUI observed (reduced with `describeShape`, never content) to
 *   the probe directory. Returns `written: false` when probing is off, and fails with `invalid_shape` when the value
 *   is not a shape that `describeShape` could produce.
 */
export const ContextInsights = Rpc.define({
  id: "context-insights",
  methods: {
    status: {
      input: { type: "object", additionalProperties: false },
      output: {
        type: "object",
        properties: {
          version: { type: "string" },
          probe: { type: "boolean" },
          captured: { type: "number" },
        },
        required: ["version", "probe", "captured"],
        additionalProperties: false,
      },
    },
    recordProbe: {
      input: {
        type: "object",
        properties: { name: { type: "string" }, shape: { type: "object" } },
        required: ["name", "shape"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: { written: { type: "boolean" } },
        required: ["written"],
        additionalProperties: false,
      },
      errors: {
        invalid_shape: { type: "object", additionalProperties: false },
      },
    },
  },
  events: {},
})
