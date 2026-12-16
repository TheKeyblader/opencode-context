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

Releases are staged on npm by the `release` workflow when a `v*` tag is pushed, and go live once the maintainer approves
them. npm trusts that workflow through trusted publishing, so no npm token exists anywhere. Only repository admins can
push `v*` tags.

1. Open a pull request `chore: release X.Y.Z` that sets `version` in `package.json` and renames `## [Unreleased]` in
   `CHANGELOG.md` to `## [X.Y.Z] - YYYY-MM-DD`, with a new empty `## [Unreleased]` above it and the compare links
   at the bottom.
2. Once it is merged, tag the merge commit and push the tag: `git tag vX.Y.Z && git push origin vX.Y.Z`.
3. The workflow checks that the tag matches the version, runs `bun run check`, stages the version with provenance,
   and creates the GitHub release from the changelog section.
4. Approve the staged version with 2FA, in the Staged Packages tab on npmjs.com or with `npm stage list` then
   `npm stage approve <stage-id>`, after checking its name, version and file list.

0.1.0 was staged by hand, before the trusted publisher existed.
