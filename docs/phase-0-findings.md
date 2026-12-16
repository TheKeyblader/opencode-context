# Phase 0 findings

Observed on Windows 11 with OpenCode 2.5.1 and `@opencode/plugin` 2.5.1. The plugin was loaded from the global
`opencode.json` as a local directory, with `options.probe: true`. Probe files hold shapes only (see
`src/core/shape.ts`), and live in the git-ignored `.probe/` directory.

## Loading

- A local directory entry in the global `plugins` list loads every part. `GET /api/plugin` reports
  `context-insights` as `{ type: "local" }` with features `server`, `rpc` and `gui`, status `active`. The id comes from
  the server part's `Plugin.define`.
- **There is one server-part instance per location (directory).** State such as counters lives per instance. An RPC call
  over HTTP without a location reaches a different instance than the sessions of a project. Route it with the header
  `x-opencode-directory: <directory>`; a `location` query parameter is rejected (`Expected object`).
- The RPC HTTP route is `POST /api/rpc/<rpc id>/<method>` with the body `{ "input": { … } }`. The response is
  `{ "output": { … } }`.
- A JSON import of `package.json` (`with { type: "json" }`) works in the server part.
- The GUI bundle builds into one CommonJS file (7 kB). Vite 8 warns that the preset's `inlineDynamicImports` is
  deprecated; that is in `@opencode/plugin/gui/vite`, not in our code.

## The `context` hook

The event has the keys `sessionID`, `model`, `system`, `messages`, `options`, `agent` and `tools`.

- **`system`** is an array of `{ type: "text", text }` parts. In the observed sessions it had 4 parts. One of them
  (the largest) carries `metadata.experimental.instructions`, an array of `{ key, text }`. Observed keys:
  `core/codemode`, `core/mcp-guidance`, `core/reference-guidance`, `core/skill-guidance`, `core/instructions`,
  `core/date`, `core/environment`. `core/instructions` holds the configured instruction files (`AGENTS.md`, global
  instructions) concatenated, so per-file sizes need the `contextRaw` index (below).
- **`messages`** use a provider-neutral shape: `{ id?, role, content: Part[], metadata? }`.
  - Roles seen: `user`, `assistant`, `tool`, and `system`. `system` messages appear mid-conversation; they are
    injected notices (background results, reminders), the "injected" category of the plan.
  - Part types seen: `text`, `reasoning`, `tool-call` (`id`, `name`, `input`, `providerExecuted`, `providerMetadata`)
    and `tool-result` (`id`, `name`, `namespace`, `result`, `providerExecuted`, `cache`, `providerMetadata`).
  - User messages carry `metadata` with `displayText`, `comments`, `attachments`, `agent` and `model`.
  - A loaded skill shows up as the result of a `skill` tool call; the skill catalogue is in `core/skill-guidance`.
- **`tools`** is a record keyed by tool name, each `{ description, input }` (JSON Schema). The set depends on the
  agent: a `general` sub-agent had no `subagent` or `question` tool.
- **`options`** starts empty according to the docs, but with the `claude-agent` provider it already contains
  `claudeCodeAgent` and `claudeCodeInstructions` (about 24 k characters, the system prompt the provider sends). The
  provider moves the system prompt into an option, so composition must not assume `system` is all there is.
- `model` is `{ providerID, id, variant }`, `agent` the agent id.

## Sessions and sub-agents

- `ctx.session.get({ sessionID })` returns `Session.Info`. A root session has **no** `parentID` key; a sub-agent's
  session has `parentID` set to the parent session id. This is how the Fleet tree is built.
- `Session.Info` also carries `tokens` (`input`, `output`, `reasoning`, `cache.read`, `cache.write`), `cost`, `agent`,
  `model`, `time` (`created`, `updated`, `busy`, `idle`, `viewed`) and `outcome`. With the `claude-agent` provider,
  `cost` is 0.

## OpenCode already computes context usage

The client exposes two experimental endpoints that cover much of what the plan meant to compute in `compose.ts` and
`tokens.ts`:

- `client.experimental.session.contextUsage({ sessionID, topItems?, includeText? })`
  (`GET /api/experimental/session/{id}/context/usage`): `estimatedTotal`, `window` (`measured`, `limit`,
  `compactionTrigger`, `reserve`, `lastOutput`, `lastReasoning`, `model`), `cache` (last step and session totals,
  `misses`), `media`, `prompt` (system slices with `source`, `chars`, `tokens`), `compacted`, `compactionCount`,
  `buckets` and `steps`.
  - Buckets: `codemode`, `files`, `shell`, `agents`, `media`, `compaction`, `notices`, `skills`, `agents_global`,
    `agents_local`, `mcp`, `cm_catalog`, `baseline`, `reasoning`, `chat`. Each has `tokens`, `count` and its top
    `items` (`label`, `tokens`, `chars`, `ref`). Labels can be file paths: never persist them.
  - Steps: `seq`, `messageID`, `prompt`, `input`, `output`, `reasoning`, `cacheRead`, `cacheWrite`, `delta`,
    `primary` (dominant bucket) and `label` (free text, the start of the prompt).
- `client.experimental.session.contextRaw({ sessionID, includePrompt? })`
  (`GET /api/experimental/session/{id}/context/raw`): a wire-ordered index of every system slice, tool definition and
  message part, each with `slot`, `role`, `category` (a bucket id), `title`, `chars`, `tokens`, `offsetTokens` and a
  `ref` to the message, part, instruction or tool.

Both are experimental and only cover the session's active epoch (since the last compaction).

- `topItems` must be at least 1 when given; `0` is rejected with HTTP 400. The installed type (`number | undefined`)
  does not say so. Omit it for the default.
- `prompt` holds `system` slices and `tools` entries, each `{ label, source, chars, tokens }`.
- Buckets with tokens counted on both sides also carry `inTok` and `outTok`.
- Both endpoints work from the GUI through `ctx.client` without extra routing.

## The GUI side

The `Context` panel opens with `/context` in OpenCode Desktop on Windows, renders, and reaches the server part through
`ctx.client.rpc`. Its "Record probe" button sends the shapes of what the GUI can read.

- `data.session.get(id)` returns the same `Session.Info` as the server part.
- `data.session.message.list(id)` is filled after `data.session.message.sync(id)`. Its messages are OpenCode's stored
  messages, **not** the provider-neutral shape of the `context` hook. They are discriminated by `type`:
  - `user`: `id`, `text`, `files`, `agents`, `metadata` (`displayText`, `comments`, `attachments`, `agent`, `model`),
    `time.created`.
  - `assistant`: `agent`, `model`, `content`, `time` (`created`, `firstToken`, `streamed`, `completed`), `finish`,
    `rawFinish`, `cost`, and **`tokens`** (`input`, `output`, `reasoning`, `cache.read`, `cache.write`) for that step.
    Some also carry `native`. `content` parts are `reasoning` / `text` (`text`, `time`, `native`) or `tool` (`id`,
    `name`, `time` with `created`, `ran`, `completed`, `state`, `executed`). A tool `state` has `status`, `input`, a
    `metadata` object (for `shell`: `status`, `truncated`, `exit`) and `content` (the output parts).
  - `idle`: `outcome` and `time.created`, a marker at the end of a run.
- So real tokens per step and tool activity (file reads, commands with exit codes and timings) can be read on the GUI
  side, without a server-side capture. This covers phase 3 (File Activity, Commands) from stored data.
- `props.session.background` was empty: no sub-agent was running at the time.

## Probe safety

`recordProbe` refuses any value that `describeShape` could not have produced: a raw `{ prompt: "…" }` returns the
`invalid_shape` RPC error (HTTP 400 over the RPC route) and writes nothing. Over HTTP, a declared error comes back as
`{ _tag: "RpcError", type, message, data }`.

## Not verified yet

- The `compaction` hook: no compaction happened during the probe.
- The Fleet data while sub-agents run (`props.session.background` with live tasks).

## Consequences for phase 1

- Build the Context panel on `contextUsage` and `contextRaw` rather than re-deriving the composition. Keep the `context`
  hook for what they do not give: per-request history (they only describe the current epoch), the tool set per request,
  and the `options`-borne system prompt.
- `compose.ts` shrinks to mapping OpenCode buckets onto the plan's categories, and `tokens.ts` to calibration where
  `contextUsage` reports estimates.
- Token Stats and Context Stats (steps, turns, cost) can come from the GUI's `message.list` alone; File Activity and
  Commands too. The server part is then needed mostly for history across compactions and for events.
- Every server-side aggregate must be keyed by location as well as session, or read through the RPC with the right
  `x-opencode-directory`.
