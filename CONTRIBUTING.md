# Contributing

This project follows the shared contributing guide:
<https://github.com/TheKeyblader/.github/blob/main/CONTRIBUTING.md>.

Project-specific notes, which take precedence where they differ:

- Stack: TypeScript, Solid (GUI), Bun as package manager, vitest, Prettier. Run `bun run check` before you push.
- `@opencode/plugin` is pinned to an exact version because the GUI API is experimental. Bumping it is its own pull
  request, retested against the installed OpenCode Desktop.
- The plugin must never persist prompt, message or tool content; see "Privacy" in [AGENTS.md](AGENTS.md).
- Agent-specific working rules are in [AGENTS.md](AGENTS.md).
