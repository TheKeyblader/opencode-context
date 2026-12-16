import { describe, expect, it } from "vitest"
import { summarizeRequest, type RequestLike } from "../src/core/summary"

const SECRET = "SECRET-token-1234"
const PATH = "C:/Users/me/private/INSTRUCTIONS.md"

const event: RequestLike = {
  sessionID: "ses_1",
  agent: "build",
  model: { providerID: "anthropic", id: "claude", variant: "high" },
  system: [
    { type: "text", text: SECRET, metadata: { experimental: { instructions: [{ key: "core/base", text: SECRET }] } } },
    { type: "text", text: SECRET, metadata: { experimental: { instructions: [{ key: PATH, text: SECRET }] } } },
  ] as unknown as RequestLike["system"],
  messages: [
    { role: "user", content: [{ type: "text", text: SECRET }] },
    {
      role: "assistant",
      content: [
        { type: "reasoning", text: SECRET },
        { type: "tool-call", input: SECRET },
      ],
    },
  ],
  tools: { search_files: { description: SECRET } },
}

describe("summarizeRequest", () => {
  const result = summarizeRequest(event)
  const json = JSON.stringify(result)

  it("leaks neither text nor non-core instruction keys", () => {
    expect(json).not.toContain(SECRET)
    expect(json).not.toContain(PATH)
    expect(json).not.toContain("private")
  })

  it("keeps structure: core keys, counts, tool names, roles and part types", () => {
    expect(result.instructionKeys).toEqual(["core/base"])
    expect(result.otherInstructionKeys).toBe(1)
    expect(result.systemParts).toBe(2)
    expect(result.toolNames).toEqual(["search_files"])
    expect(result.messages).toEqual([
      { role: "user", partTypes: ["text"] },
      { role: "assistant", partTypes: ["reasoning", "tool-call"] },
    ])
  })
})
