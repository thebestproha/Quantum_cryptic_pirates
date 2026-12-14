# Team workflow

The repository's `main` branch is the integration base. The four initial
contribution areas and their path ownership are maintained in
[`FILE_OWNERSHIP.md`](./FILE_OWNERSHIP.md); shared data shapes and invariants
are maintained in [`TEAM_CONTRACTS.md`](./TEAM_CONTRACTS.md). Those documents
supersede older ownership tables. For new work, branch from the latest
`origin/main` and preserve existing teammate branches.

## GitHub workflow

1. Confirm a clean worktree, fetch `origin`, and fast-forward local `main` to
   the latest `origin/main`.
2. Create a task branch only when it does not already exist; otherwise resume
   the assigned branch without overwriting its work.
3. Keep changes scoped to the assigned paths and their tests. Coordinate
   protected/shared-file edits before starting them.
4. Open a focused pull request targeting `main`; request review from affected
   module owners and the repository owner.
5. Resolve feedback and confirm required CI checks pass. Only the repository
   owner merges.
6. Never force-push, push feature work directly to `main`, commit credentials,
   or include `node_modules` and build output.

## Local quality checks

```sh
npm ci
npm run dev
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

Run focused tests while iterating and the complete checks before requesting
review. GitHub Actions repeats typecheck, lint, formatting, tests, and build
for pull requests targeting `main`.

## Integration and conflict prevention

- Agree on shared contract changes before editing them. Keep one agreed owner
  for shared types, route registration, global design tokens, root tooling,
  and CI.
- Import shared types from `src/types` and feature contracts through the
  relevant `src/modules/*` public entry point. Do not reach into another
  module's implementation details.
- Use `src/engine/bit-order.ts` for basis indexing, displayed bitstrings, and
  basis-state CNOT behavior; never add a local bit-order alternative.
- Keep engine code pure TypeScript and independent of React, app code, and
  feature modules.
- Follow the team's agreed rebase-or-merge policy when bringing `main` into a
  feature branch; resolve conflicts on that branch, then rerun all checks.
- Use `.github/pull_request_template.md` to report changed paths, contracts,
  dependencies, integration effects, test results, and known limitations.

See [`INTEGRATION_GUIDE.md`](./INTEGRATION_GUIDE.md) for branch setup and
step-by-step PR guidance.
