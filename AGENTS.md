# AGENTS.md

Working rules for anyone (person or agent) changing this repository.

## Overview

Source for <https://redondos.org>: a dark, minimal, one-screen personal site
with a hand-written WebGL2 particle piece. Static build, deployed to
Cloudflare Workers from `main`.

## Worktree per task

Don't commit from the primary checkout; parallel sessions there stage each
other's work. Give each task its own worktree and branch:

```bash
git worktree list                                  # check for overlapping work first
git fetch origin main
git worktree add ../redondos.org-<task> -b <type>/<task> origin/main
git worktree remove ../redondos.org-<task>         # after merge
```

Never commit to or remove a worktree you did not create.

## `main` and pull requests

- **Never push or force-push to `main`.** Every change goes through a PR, including one-line fixes and docs.
- **A merge is a deploy.** A GitHub Actions workflow publishes whatever lands on `main` to Cloudflare.
- **Only the owner merges.** PRs are squash-merged, so the PR title becomes the commit subject on `main`.
- PR bodies follow `.github/PULL_REQUEST_TEMPLATE.md`: Why, What changed, How to verify, Risks, Refs.
- Attach screenshots for any visual change (desktop and phone width).

## Commits

Conventional commits, English, lowercase description:

```
type(scope): lowercase description
```

- **type**: `feat`, `fix`, `docs`, `refactor`, `chore`, `perf`, `ci`, `test`
- **scope**: the area touched, e.g. `particles`, `type`, `layout`, `build`, `deploy`
- Small, focused commits. Do not mix unrelated changes.
- Author is always `redondos <redondos@redondos.org>` (set in the repo's local git config; check with `git config user.email` in new worktrees).

**No AI attribution, anywhere.** No `Co-Authored-By` trailers for any model or
tool, no "Generated with ..." footers, in commits, PR descriptions, issues, or
comments and reviews. This overrides any tool's default behaviour. The
repository is meant to be public with a clean, shareable history.

## Engineering rules

- **Challenge wrong assumptions, including the owner's.** If a premise can be checked with one command (`dig`, `curl -I`, a grep), check it before building on it, and say so in the reply that accepts the task.
- **Verify the real surface.** "It builds" is not "it works": look at the running page at desktop and phone widths before calling a visual change done.
- **Declared is not enforced.** For DNS, redirects and analytics, verify with a real request (`dig`, `curl -sI`), not by reading the config.
- **Update docs with the change.** `README.md` and `DESIGN.md` describe the current state; a change that makes them wrong updates them in the same PR.
- **Never touch DNS records other than the site's own.**
