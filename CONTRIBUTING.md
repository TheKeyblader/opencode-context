# Contributing

This project follows the shared contributing guide:
<https://github.com/TheKeyblader/.github/blob/main/CONTRIBUTING.md>.

Project-specific notes, which take precedence where they differ:

- Stack: TypeScript, Solid (GUI), Bun as package manager, vitest, Prettier. Run `bun run check` before you push.
- `@opencode/plugin` is pinned to an exact version because the GUI API is experimental. Bumping it is its own pull
  request, retested against the installed OpenCode Desktop.
- The plugin must never persist prompt, message or tool content; see "Privacy" in [AGENTS.md](AGENTS.md).
- A pull request that changes what users see or install adds a line under `## [Unreleased]` in
  [CHANGELOG.md](CHANGELOG.md).
- Agent-specific working rules are in [AGENTS.md](AGENTS.md).

## Releasing

Releases are published to npm by the `release` workflow when a `v*` tag is pushed. npm trusts that workflow through
trusted publishing, so no npm token exists anywhere.

1. Open a pull request `chore: release X.Y.Z` that sets `version` in `package.json` and renames `## [Unreleased]` in
   `CHANGELOG.md` to `## [X.Y.Z] - YYYY-MM-DD`, with a new empty `## [Unreleased]` above it and the compare links
   at the bottom.
2. Once it is merged, tag the merge commit and push the tag: `git tag vX.Y.Z && git push origin vX.Y.Z`.
3. The workflow checks that the tag matches the version, runs `bun run check`, publishes with provenance, and creates
   the GitHub release from the changelog section.

The very first version had to be published by hand, because npm only lets a trusted publisher be added to a package
that already exists.
