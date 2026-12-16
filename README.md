# opencode-context-insights

An OpenCode V2 plugin that shows what fills a session's context window in OpenCode Desktop: the composition of each
model request, token and cost figures, how the context evolves, and the tree of sub-agents.

Status: **in development** (phases 0 to 2 of [`docs/plan.md`](docs/plan.md) done). Not published.

Inspired by [dsh-context](https://github.com/bowenliang123/dsh-context) (Apache-2.0), a plugin for DeepSeek Harness.
This project reuses its ideas and feature layout, not its code.

## Develop

Requires Bun and OpenCode V2 Desktop.

```bash
bun install
bun run check   # typecheck, tests, build, format check
bun run dev     # rebuild the GUI bundle on every change
```

Load the local checkout from the **global** OpenCode config (`~/.config/opencode/opencode.json`), the only one
OpenCode Desktop reads GUI plugins from:

```jsonc
{
  "plugins": ["C:/path/to/this/repository"],
}
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE). dsh-context, which inspired the feature layout, is Apache-2.0; no code was taken from it.
