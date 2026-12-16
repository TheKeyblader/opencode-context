# @enx2/opencode-context-insights

An OpenCode V2 plugin for OpenCode Desktop that shows what fills a session's context window, how it got there, and
what the session and its sub-agents did and cost.

Status: early releases (0.x), see [CHANGELOG.md](CHANGELOG.md). The roadmap is in [`docs/plan.md`](docs/plan.md).

## What it shows

**Context panel** (`/context`, or the indicator in the session header):

- **Current context**: the window occupancy and its composition by OpenCode's context buckets, grouped into setup,
  conversation and tool output, with the share of each.
- **Timeline**: the prompt size of every request of the session, across compactions, in total or as deltas, per step
  or per turn, with compaction and model-switch markers.
- **Events**: compactions, model and agent switches, injected notices, skills loaded, commands you ran.
- **File activity**: files read, written, edited and searched, with lines added and removed.
- **Commands**: programs run, failures, durations.
- **Fleet**: the tree of sub-agents with their status, last context size and cost.
- **Token stats** and **context stats**: tokens by kind, cache hit ratio, steps, turns, cost.

**Context browser** tab: every part of the next request, grouped by bucket and sorted by size; expand one to read it.

**Insights** tab: usage across sessions over 7 days, 30 days or all time: totals, activity heatmap, cost per day,
models, tools and the most expensive sessions.

**Header indicator**: a small bar of the context composition next to the app's own ring; click it to open the panel.

**Settings** (Settings › Context insights, or the gear in the panel): which cards show, their order and whether they
start open, the timeline defaults, and the header indicator.

Everything is read from the OpenCode server's own data; the plugin does not hook model requests and stores nothing
but its settings.

## Privacy

The plugin sees every session on the machine. It never stores or logs message, prompt or tool content. The Context
browser shows content only when you expand an item, and drops it when you collapse it. Other views show numbers,
configuration identifiers (model, agent, skill and tool ids), file paths in File activity, program names in Commands
(never command lines), and session titles in Fleet and Insights. The full rules are in [AGENTS.md](AGENTS.md).

## Install

Requires OpenCode V2 Desktop. Add the plugin to the **global** OpenCode config (`~/.config/opencode/opencode.json`),
the only one OpenCode Desktop reads GUI plugins from:

```jsonc
{
  "plugins": ["@enx2/opencode-context-insights"],
}
```

Or run `opencode plugin add @enx2/opencode-context-insights`. To work on the plugin, point the entry at a local checkout
instead (`"C:/path/to/this/repository"`).

The GUI API of OpenCode is experimental: the plugin pins `@opencode/plugin` to the OpenCode version it was tested
with (currently 2.5.1).

## Develop

Requires Bun.

```bash
bun install
bun run check   # typecheck, tests, build, format check (CI runs the same)
bun run dev     # rebuild the GUI bundle on every change; OpenCode Desktop reloads it
```

After changing the server part (`src/index.ts`), run `/reload` in OpenCode.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE). dsh-context, which inspired the feature layout, is Apache-2.0; no code was taken from it.
