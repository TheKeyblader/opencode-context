---
name: Open PR
description: Push the current branch and open a draft pull request on GitHub with a Conventional Commits title and the AI disclosure, following this repository's CONTRIBUTING rules.
---

Use this when a branch is ready to be shown to the maintainer. Agents open pull requests; only the maintainer merges.

## Preconditions

1. The current branch is not `main`, and it starts from an up-to-date `origin/main` (`git fetch origin` then
   `git log origin/main..HEAD`). If `main` moved, merge it in; do not rebase a branch that is already under review.
2. `git status` is clean, apart from files that must not be committed (`.probe/`, `dist/`, local config). Stop and ask
   if anything else is uncommitted.
3. `bun run check` passes, once the project has a `package.json`.
4. One concern, about 400 changed lines at most excluding lockfiles (`git diff --stat origin/main...HEAD`). If it mixes
   concerns, say so and propose a split instead of opening the pull request.
5. The `reviewer` agent has reviewed the branch and its blocking findings are fixed.

## Steps

1. Write the title: Conventional Commits, imperative mood, no trailing period, at most 72 characters
   (`feat: add context panel skeleton`). Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`. It becomes the
   subject of the squashed commit.
2. Write the body, short and factual, in English:
   - **Why**: the problem or the plan step this addresses. The diff already shows _what_.
   - **Notes for review**: anything unverified, any deviation from the docs, any new dependency and its reason.
   - **AI assistance**: which model and tool produced the change and how it was checked (for example, "Implemented by
     Claude Sonnet sub-agents, reviewed by Claude Opus; `bun run check` passes; not run in OpenCode Desktop").
   - End with the trailer line `AI-Assisted-By: Claude (Anthropic), via OpenCode`, so the squashed commit keeps it.
     Write the body to a file in the session scratchpad, not in the repository.
3. Show the title and body to the user before publishing.
4. Publish:

   ```bash
   git push -u origin HEAD
   gh pr create --draft --base main --title "<title>" --body-file <body-file>
   ```

5. Report the pull request URL. Mark it ready for review (`gh pr ready`) only when the user asks.

Never merge, never push to `main`, never force-push a branch that is under review.
