# Plan: OpenCode GUI plugin inspired by dsh-context

Source of inspiration: <https://github.com/bowenliang123/dsh-context> (Apache-2.0, plugin for DeepSeek Harness).
Target: OpenCode V2, OpenCode Desktop, through the `@opencode/plugin/gui` SDK (**experimental** API).

Reference docs:

- <https://opencode.ai/docs/build/plugins/>
- <https://opencode.ai/docs/build/plugins/gui/>
- <https://opencode.ai/docs/build/plugins/server/>
- <https://opencode.ai/docs/build/plugins/rpc/>

## Feasibility

Feasible. Almost everything dsh-context does has an equivalent in OpenCode V2:

| dsh-context                             | OpenCode V2 equivalent                                                                                                                                                           |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Context** tab (per-session dashboard) | `Panel` in the session side area (`wide: true`)                                                                                                                                  |
| **Fleet** tab (parent and child agents) | A second `Panel`, fed by child sessions and `session.background`                                                                                                                 |
| **`/context`** command                  | `Command` with `slash: { name: "context" }`, which opens a dialog                                                                                                                |
| Occupancy ring, quick indicator         | `Slot` `session.header` or `ComposerPill`                                                                                                                                        |
| **Preferences** card                    | `SettingsPage` and `Store.global`                                                                                                                                                |
| System prompt prefix or suffix          | Server hook `session.hook("context")` → `event.system.push(...)`                                                                                                                 |
| Actual composition of each request      | `context` hook: it receives `system`, `messages` and `tools` just before the call to the model. The system prompt also lists its sources in `metadata.experimental.instructions` |
| Compactions, pruning, model changes     | `compaction` and `experimental.model.resolve` hooks, plus `ctx.event.subscribe`                                                                                                  |
| File Activity, executed commands        | `ctx.tool.hook("execute.before" / "execute.after")`                                                                                                                              |
| Real tokens and cost                    | `session.server.data` on the GUI side (tokens per type, `cost`), and `model.cost` for prices                                                                                     |

**One limitation:** the GUI API does not offer a full-screen central page like dsh-context's "Context Insights". It will
have to be shown in a wide side panel or in a dialog. An embedded `WebContentsView` is also possible, but heavier.

## Architecture

A single npm package, with three parts:

```
opencode-context/
├── package.json        exports: ".", "./rpc", "./gui-experimental"
├── src/
│   ├── index.ts        Server part: hooks, capture, aggregation
│   ├── rpc.ts          RPC contract between the server part and the GUI
│   ├── core/           Pure logic, testable with vitest
│   │   ├── categories.ts OpenCode's context buckets as display segments, in 3 groups (setup, conversation, tools)
│   │   ├── stats.ts      steps, turns, tokens by kind, cost, from the stored messages
│   │   └── diff.ts       difference between a step and the previous one
│   ├── gui.tsx         GUI entry point: Plugin.define({ ...definition, setup })
│   └── gui/
│       ├── definition.ts  stores, i18n (fr/en), icons
│       ├── panels/        ContextPanel, FleetPanel, InsightsPanel
│       ├── cards/         CurrentContext, TokenStats, Timeline, Browser, Events, FileActivity, Commands
│       └── charts/        hand-written SVG (stacked bars, timeline, heatmap, ring)
└── vite.config.ts      preset gui() → dist/gui-experimental.cjs
```

- **Server side.** On each model call, the `context` hook computes a **compact summary** of the request: the size
  of each category and of each item. This summary is stored in `ctx.storage` under the key
  `snap/<sessionID>/<step>`. The content itself is not stored: the Context Browser reads it back on demand via
  `ctx.session.context`. Storage stays light, and no sensitive data is duplicated.
- **RPC.** Methods `session.summary`, `session.step(n)` (detailed content, loaded on demand), `fleet(sessionID)` and
  `insights({ range })`, plus an `updated` event to refresh the GUI live.
- **GUI side.** Solid, with homemade SVG charts. The bundle must fit in a single CJS file, and the `solid-js/*` or
  `effect/*` submodules outside the shared list are forbidden, so it is better to avoid heavy charting libraries.

## Phases

### Phase 0: feasibility prototype (½ to 1 day)

- [x] Create the skeleton and load it locally from the **global** `opencode.json` (it is the only one Desktop reads for
      the GUI). Run `vite build --watch`.
- [x] Check that the GUI part loads on Windows and that an empty panel is displayed.
- [x] Record, in a local debug file, the exact shape of what the `context` hook receives: system parts,
      messages, tools, and how skills and instructions appear in them.
- [x] Check what `data.session.message.list` contains (real tokens per step) and how to find the parent of a
      child session.

### Phase 1: MVP

- [x] `categories.ts` and `stats.ts`, with unit tests (#3). Phase 0 showed that OpenCode already measures the
      composition (`experimental.session.contextUsage`, 15 buckets) and stores real tokens per step, so the plugin
      displays these instead of classifying and estimating requests itself; the 8 categories planned for `compose.ts`
      are replaced by OpenCode's buckets grouped for display. Server capture moves to phase 2, for history across
      compactions.
- [x] **Context** panel with three cards: Current Context (stacked bar relative to `window.limit`), Token Stats and
      Context Stats (steps, turns, cost) (#4).
- [x] The `/context` command (done in phase 0) and an indicator, only if it adds something to the app's own context
      ring (#5).

### Phase 2: context evolution

- [x] **Timeline** per step or per turn, in Total or Delta mode, with markers for compactions and model changes.
- [x] **Context Browser**: expandable categories, content loaded on demand, difference with the previous step.
- [x] **Context Events**: injections, compactions, pruning, model changes.

### Phase 3: activity

- [x] **File Activity**: reads, writes, searches, with +/− lines.
- [x] **Executed commands**: status, duration and program used.

### Phase 4: Fleet

- [x] Tree of parent and child agents, with the context size and cost of each, and live status via
      server events.

### Phase 5: Insights and settings

- [x] View of all sessions: KPIs, 7-day cost, heatmap, models and tools, most expensive sessions
      (`ctx.tabs.open`) (#25). Top skills left out: `stats` does not report them and reading every session's messages
      is too heavy.
- [x] `SettingsPage`: displayed panels, timeline default values, header indicator (#26). The system prompt prefix and
      suffix are left out for now: they change what is sent to the model, beyond observing.

### Phase 6: polish

- [x] CI running `bun run check` on every pull request, required on `main` (#29).
- [x] Remove the phase 0 probe (#30).
- [x] README describing the views, privacy, install and development.
- [x] Compatibility verified on the installed package (`npm pack`), not only on the locally linked copy (#32).
- [x] npm publication from a release pipeline triggered by a version tag, staged for the maintainer's approval (0.1.0).

## Risks

- **Experimental GUI API**: it may break on an OpenCode update. Pin the version of `@opencode/plugin` and
  retest on each update.
- **Sessions predating the plugin**: no longer a risk. Every view reads the server's stored data, so older sessions
  show like new ones.
- **Token precision**: the split per bucket is OpenCode's own estimate (`contextUsage`); step sizes come from the
  tokens the provider reported.
- **License**: dsh-context is under Apache-2.0 and targets another host (DeepSeek Harness), so we take inspiration from
  the ideas and the organization of functions, not from the code. If a piece is reused, keep the license notice.
