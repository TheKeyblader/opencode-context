# Agent guide

This repository is `opencode-context-insights`: an OpenCode V2 plugin that shows what fills a session's context window
(composition per request, token and cost figures, timeline, sub-agent fleet) in OpenCode Desktop. It is inspired by
[dsh-context](https://github.com/bowenliang123/dsh-context) (Apache-2.0): we reuse its ideas and feature layout, not its
code. The roadmap is [`docs/plan.md`](docs/plan.md); findings from each phase go in `docs/`.

Contributions follow [TheKeyblader's CONTRIBUTING](CONTRIBUTING.md). This file turns it into working rules for agents.

## Layout

```text
src/index.ts         Server part: Plugin.define from @opencode/plugin (hooks, capture, RPC implementation)
src/rpc.ts           RPC contract shared by the server part and the GUI
src/core/            Pure logic, no OpenCode imports, unit-tested with vitest
src/gui.tsx          GUI entry (./gui-experimental): Plugin.define({ ...definition, setup })
src/gui/             GUI definition, panels, cards, charts
test/                vitest tests
docs/                Plan, phase findings, decisions
.opencode/           Project agents, commands and skills for working on this repository
```

## Commands

Bun is the package manager. Run everything from the repository root.

| Command                           | What it does                                                            |
| --------------------------------- | ----------------------------------------------------------------------- |
| `bun install`                     | Install dependencies from `bun.lock`                                    |
| `bun run typecheck`               | `tsc --noEmit` on the whole project                                     |
| `bun run test`                    | vitest, once                                                            |
| `bun run build`                   | Build the GUI bundle `dist/gui-experimental.cjs`                        |
| `bun run dev`                     | `vite build --watch`: OpenCode Desktop reloads the GUI on every rebuild |
| `bun run format` / `format:check` | Prettier                                                                |
| `bun run check`                   | typecheck + test + build + format:check: run it before every commit     |

`/check` (see `.opencode/commands/check.md`) runs `bun run check` and summarises failures.

## The API is newer than you

The plugin API is OpenCode V2, `@opencode/plugin` **2.5.1**, pinned exactly. The GUI SDK is experimental. Your training
data very likely predates it or describes the V1 plugin API (`@opencode-ai/plugin`, `event` hooks on a returned object):
**do not write V1 code and do not guess signatures.** Load the `opencode-plugin-api` skill and check the installed type
declarations in `node_modules/@opencode/plugin/dist/` before using any API. If the docs and the types disagree, the
types win; note the discrepancy in the phase findings.

Hard constraints of the GUI bundle:

- One CommonJS file, built by the `gui()` Vite preset. No second chunk.
- Only the shared modules may be imported at runtime: `effect`, `@opencode/plugin/gui`, `@opencode/plugin/rpc`,
  `@opencode/client`, `solid-js`, `solid-js/web`, `solid-js/store`, `@opencode/client/solid`. No other `effect/*`,
  `solid-js/*` or `@opencode/*` subpath: the build fails on them. No charting library: charts are hand-written SVG.
- Keep module scope and `setup` light. Register contributions in `setup`, do work in components.
- Read `ctx.client`, `ctx.sessions.current()` and `props.session` where you use them, never once at setup time.
- The plugin id is `context-insights`. Ids in the `opencode` namespace are reserved and do not load.

## Privacy

The plugin sees every prompt, file and tool output of every session on the machine, including work sessions.

- Never persist message, prompt or tool content. Store sizes, counts, ids and category names only. The Context Browser
  shows part titles and, when the user expands an item, its content, read on demand (`contextRaw`, the GUI's message
  store). It keeps them in memory only while shown, and never stores or logs them. Other views render numbers,
  fixed labels and configuration identifiers (model, agent and skill ids), never titles, paths or content. The File
  activity view also shows file paths to the user (never stored or logged); it never shows file content, search
  patterns, patches or edit strings. The Commands view shows only program names, never command lines, arguments or
  output. The Fleet and Insights views show session titles (the task descriptions, the most expensive sessions), agent,
  model and tool ids, statuses and numbers, never prompts or messages; session ids appear only on hover and to open
  the session.
- To inspect what a hook or an API returns, record its **shape** (keys, types, string lengths), never its values, in a
  local file outside the repository. The phase 0 probe that did this was removed once its findings were written down
  (`docs/phase-0-findings.md`).
- No network calls other than to the local OpenCode server.

## Code rules

From CONTRIBUTING, made concrete:

- **English everywhere in the repository**: code, comments, docs, commit messages.
- **Exported symbols get a TSDoc comment** describing the contract. Private code gets comments only for the _why_
  (constraint, invariant, workaround, link). No comments that restate the name.
- **Fail loudly and early.** No empty `catch`. A hook that cannot do its job logs once and rethrows or leaves the request
  untouched on purpose, with a comment saying which.
- **Delete instead of commenting out.**
- **No new dependency without a written reason** in the commit body (and `docs/decisions.md` for runtime ones). Runtime
  dependencies of the GUI end up in the bundle: prefer none.
- **Match the surrounding code**; Prettier and `.editorconfig` decide style, not review.
- **Tests:** `src/core/` is pure and tested. Write assertions that pin behaviour that matters (a classification, a
  rounding rule, an edge case), not that a getter returns what was set.

## Git workflow

The repository is <https://github.com/TheKeyblader/opencode-context> (remote `origin`, SHA-256 object format).
Changes reach `main` only through pull requests, which the maintainer squash-merges.

- Never push to `main`. Work on a branch named `<type>/<short-topic>` (`feat/context-panel`), from an up-to-date
  `main`.
- Inside a branch, commit freely until review starts. Every commit carries the AI trailer:

  ```text
  AI-Assisted-By: Claude (Anthropic), via OpenCode
  ```

- One concern per pull request, about 400 changed lines at most (lockfiles and generated files excepted, and committed
  separately when they are large).
- Open the pull request with the `open-pr` skill: draft by default, title in Conventional Commits form and imperative
  mood (`feat: add context panel`), since it becomes the squashed commit's subject; body explaining _why_ and
  disclosing the AI assistance.
- Once review has started: no force-push, no rebase, no amend. One commit per addressed comment, named after what it
  addresses. Catch up with `main` by merging it in.
- The maintainer merges. Agents never merge a pull request or push to `main`.
- Stage files by name. Never commit `dist/`, local OpenCode config, or anything machine-specific.
- A pull request that changes what users see or install adds a line under `## [Unreleased]` in `CHANGELOG.md`, in
  the user's terms. Releases follow "Releasing" in `CONTRIBUTING.md`; agents never push tags.

## Working with sub-agents

The lead agent plans, delegates implementation to `sonnet`/`haiku` sub-agents with precise, self-contained briefs, and
**verifies** every result: read the diff, run `bun run check`, and check API use against the installed types. A
sub-agent's "done" is a claim, not a result. Use the `reviewer` agent (`.opencode/agents/reviewer.md`) for a read-only
review against these rules before opening a pull request.
