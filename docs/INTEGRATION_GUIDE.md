# Integration guide

`main` is the established integration branch. Start new work from the latest
`origin/main`, and deliver changes through a reviewed pull request. Do not push
directly to `main`, merge a teammate's branch yourself, force-push, or create a
feature branch from a stale local base.

## Start or resume a feature branch

Before switching branches, confirm the worktree is clean. For a new task,
update local `main` with a fast-forward and create a task-specific branch. If
the assigned feature branch already exists, preserve and resume it instead of
creating or replacing it.

```sh
git status --short --branch
git fetch origin
git switch main
git pull --ff-only origin main
git switch -c feature/<task-name>
```

For an existing assigned branch, switch to that branch and update it only
using the team's approved fast-forward or merge process. Preserve teammate
branches and their work.

```sh
git switch feature/<assigned-branch>
git pull --ff-only origin feature/<assigned-branch>
```

## Feature and contract integration

1. Agree on the feature contract before parallel implementation. Shared
   TypeScript data contracts are in `src/types/quantum.ts`; each module's
   `index.ts` is its public type entry point.
2. Keep feature UI, tests, and implementation within owned module paths.
   Coordinate edits to types, route registration, shared components, global
   CSS, tooling, or CI with the repository owner and affected module owners.
3. Use only `src/engine/bit-order.ts` for basis indexing, bitstring display, and
   CNOT basis-index behavior. Do not duplicate or silently reverse bit order.
4. Import another feature only through its public entry point. The engine must
   remain independent of UI and feature modules.
5. Before updating a PR, fetch the base and follow the team's approved
   rebase-or-merge policy. Resolve conflicts in the feature branch, rerun
   checks, and describe contract changes and integration effects in the PR.
6. Merge only through reviewed PRs targeting `main`; the repository owner
   performs or explicitly approves each merge.

## Pull requests and quality gates

Each PR must use `.github/pull_request_template.md`, identify owned and shared
paths, list API/contract and dependency changes, explain integration impacts,
and report limitations. Request CODEOWNERS review for affected ownership areas
and satisfy any approval rules enforced by repository settings. GitHub Actions
runs typecheck, lint, formatting, tests, and a production build for pull
requests targeting `main`. Run the same checks locally before asking for
review:

```sh
npm ci
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

## Conflict prevention and coordination

- Keep PRs small, focused, and owned by one feature branch.
- Do not independently edit shared files on parallel branches. First agree
  which owner makes the shared change and how dependent branches will consume
  it.
- Do not add or upgrade packages without repository-owner approval. Include
  the reason and impact in the PR; commit manifest and lockfile together.
- Never commit credentials, local environment files, generated build output,
  or `node_modules`.
- Report a blocked dependency or contract decision in the PR rather than
  adding a local workaround or success-shaped placeholder.
- Fixtures in `src/dev/quantum-fixtures.ts` are labeled development examples,
  not calculated quantum output; do not use them to imply a feature is
  implemented.
