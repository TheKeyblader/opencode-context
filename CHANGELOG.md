# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Until 1.0.0, minor versions may change behaviour.

## [Unreleased]

## [0.1.1] - 2026-12-16

### Changed

- Releases are built and staged on npm by the repository's release workflow, with provenance, and published once the
  maintainer approves them.

## [0.1.0] - 2026-12-16

First release, for OpenCode 2.5.1.

### Added

- **Context panel** (`/context`) with cards for the current context composition by OpenCode bucket and group, a
  timeline of every request (total or delta, per step or per turn, compaction and model-switch markers), context
  events, file activity, commands, the fleet of sub-agents, token stats and context stats.
- **Context browser** tab: every part of the next request, grouped by bucket, with content loaded only when expanded.
- **Insights** tab: usage across sessions (totals, activity heatmap, cost per day, models, tools, most expensive
  sessions) over 7 days, 30 days or all time.
- **Header indicator**: the context composition next to the app's own ring; opens the panel.
- **Settings page**: cards shown, order and start state, timeline defaults, header indicator.
- English and French.

[Unreleased]: https://github.com/TheKeyblader/opencode-context/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/TheKeyblader/opencode-context/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/TheKeyblader/opencode-context/releases/tag/v0.1.0
