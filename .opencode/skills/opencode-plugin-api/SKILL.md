---
name: OpenCode plugin API
description: Look up the exact OpenCode V2 plugin API (server hooks, storage, RPC, GUI panels, commands, stores, server data) before writing or reviewing plugin code in this repository.
---

The OpenCode V2 plugin API is newer than most models' training data and the GUI part is experimental. Never write an
API call from memory. Use these sources, in this order:

1. **Installed types** — the source of truth for the pinned version (see `package.json`):
   - Server part: `node_modules/@opencode/plugin/dist/promise/` (start from `index.d.ts`; hooks live under the
     session, tool and permission contexts).
   - GUI part: `node_modules/@opencode/plugin/dist/gui/index.d.ts`, Vite preset in `dist/gui/vite.d.ts`.
   - RPC: `node_modules/@opencode/plugin/dist/rpc.d.ts`.
   - Server data used by the GUI (`session.server.data`): `node_modules/@opencode/client/dist/` (look for the Solid
     data store and `lastAssistantWithUsage`).
     Search them with grep, e.g. `grep -rn "hook<" node_modules/@opencode/plugin/dist/promise`.
2. **Official docs**, Markdown versions (append `.md` to the page URL):
   - <https://opencode.ai/docs/build/plugins.md> — package layout and loading
   - <https://opencode.ai/docs/build/plugins/server.md> — server context, storage, sessions, hooks (`context`,
     `compaction`, `experimental.model.resolve`), tool hooks, events
   - <https://opencode.ai/docs/build/plugins/gui.md> — GUI SDK: `Plugin.define`, `Panel`, `Command`, `Slot`,
     `SettingsPage`, `Store`, host APIs, usage data, bundle rules
   - <https://opencode.ai/docs/build/plugins/rpc.md> — `Rpc.define`, `ctx.rpc.register`, events
   - <https://opencode.ai/docs/build/api.md> — schemas such as `Session.Info`
3. **Phase findings** in `docs/phase-*-findings.md`: what was observed at runtime, which may differ from both.

When the docs and the types disagree, follow the types and add the discrepancy to the current phase's findings file.

Things that are easy to get wrong:

- V1 plugins (`@opencode-ai/plugin`, a function returning `{ event, "tool.execute.before" }`) are a different API. Do
  not use them.
- Server hooks are registered with `await ctx.session.hook(name, callback)` and return a disposable registration;
  dispose them in the cleanup returned by `setup`.
- The GUI bundle may only import the shared modules listed in `AGENTS.md`.
- In GUI components, read `props.session` and `ctx.client` lazily; the panel stays mounted across sessions.
