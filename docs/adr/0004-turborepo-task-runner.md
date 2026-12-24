# Turborepo runs tasks on top of pnpm workspaces

pnpm workspaces install and link the packages. Turborepo (`turbo`, root `turbo.json`) runs every task: `test`, `typecheck`, `dev` and `deploy`. We chose it over plain `pnpm -r` on 26 Sep 2026, for two reasons. It knows the package graph, so `turbo run deploy --affected` redeploys every app that depends on a changed package, not only apps whose own files changed. It also caches test and typecheck results.

Internal packages such as `packages/core` stay Just-in-Time: they export TypeScript source with no build step, and Wrangler or Vite bundles them. Because nothing is built, a `transit` task in `turbo.json` links each app's tasks to its dependencies' files, so a change in `packages/core` invalidates the apps' cached results.

## Deploy pipeline (planned)

Today `.github/workflows/ci.yml` runs step 1 only. Nothing deploys yet; see `specs/launch/issues/01-production-deploy.md`.

This is the one place the pipeline order is written. Other docs point here.

1. `turbo run test typecheck`. A failure stops the pipeline.
2. `wrangler d1 migrations apply`, as its own step. It is never a Turborepo task and never cached, so it runs exactly once, after tests and before any deploy.
3. `turbo run deploy --affected`, with `TURBO_SCM_BASE` set to the commit before the push (`${{ github.event.before }}`) and a checkout with enough history (`fetch-depth: 0`).

## Consequences

- `deploy` does not depend on `test` or `typecheck` in `turbo.json`. The CI steps above set the order. If `deploy` depended on them, a cold cache would run the tests again after migrations were already applied.
- `TURBO_SCM_BASE` makes the comparison base explicit instead of relying on Turborepo's own detection. Outside GitHub Actions, `--affected` compares against `main`, which on `main` itself finds nothing. With a shallow checkout, Turborepo treats every package as changed and deploys everything.
- Turborepo's cache is local only. There is no Remote Cache, so no Vercel account or token. Setting `TURBO_TOKEN` and `TURBO_TEAM` in CI would turn it on without anyone noticing, so don't. Revisit if CI gets slow.
- Moving back to `pnpm -r` means replacing `--affected` with hand-written path filters that know `packages/*` feeds every app.
