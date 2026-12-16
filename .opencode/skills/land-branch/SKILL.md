---
name: Land branch
description: Squash-merge a finished feature branch into main with a Conventional Commits message and the AI disclosure trailer, as this repository's stand-in for a squash-merged pull request.
---

Use this when a branch is finished and reviewed. It replaces the pull request merge of the shared CONTRIBUTING guide.

## Preconditions

1. `git status` is clean, apart from files that must not be committed (`.probe/`, `dist/`, local config). Stop and
   ask if anything else is uncommitted.
2. `bun run check` passes on the branch.
3. The branch holds one concern. If it mixes a fix and a refactor, say so and propose a split instead of landing.

## Steps

1. Write the message: a subject in Conventional Commits form, imperative mood, no trailing period, at most 72
   characters (`feat: add context panel skeleton`). Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`. The body
   explains _why_ (the diff shows _what_), wrapped at 72 columns, and names any new dependency with its reason. End
   with a blank line and the trailer:

   ```text
   AI-Assisted-By: Claude (Anthropic), via OpenCode
   ```

2. Show the message to the user before merging.
3. Merge:

   ```bash
   git switch main
   git merge --squash <branch>
   git commit -F <message-file>
   ```

   Write the message file in the session scratchpad, not in the repository.

4. Verify with `git log -1 --stat` that the commit holds exactly the branch's changes.
5. Delete the branch with `git branch -D <branch>` (the squash leaves it unmerged in git's eyes) only after the user
   confirms.

Never amend or rebase `main`.
