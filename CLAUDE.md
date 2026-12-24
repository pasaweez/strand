# Strand

Link shortener on Cloudflare Workers. In development, not deployed. Read `CONTEXT.md` for the words to use, `docs/architecture.md` for the design, `docs/adr/` for decisions, and `specs/` for open work.

## Commands

- `pnpm test`: all tests, including the dashboard's ESLint, stylesheet and design checks.
- `pnpm typecheck`
- `pnpm --filter @strand/core db:generate`: write a migration after a schema change. Migrations are additive only.

## Rules that must hold in code

- The redirect Worker never calls the app Worker or any outside service. A dashboard, database-write or analytics failure must not break a redirect.
- No ad or interstitial page before a redirect. Flagged and suspended Links show a warning page.
- All domain logic lives in `packages/core`. No app touches D1 tables directly (ADR 0001).
- Every Link has a signed-in owner. There are no anonymous Links.
- A new destination is checked before its Link goes live. If the check cannot answer, refuse the Link.
- Never store or log a visitor's IP address.
- D1 has no interactive transactions. Use `batch()` for writes that belong together.
- Outside services are injected ports with fakes in tests. D1 and the Cache API run for real through Miniflare.

## Dashboard

- English only. Every string lives in the message catalog, `apps/app/src/client/i18n.tsx` (ADR 0007).
- Build pages from shadcn blocks as shipped. Never edit `components/ui`; wrap it. Change theme tokens, not classes (ADR 0008).

## Public copy

- Do not present a feature as live before it is. The status line in `apps/site/src/layouts/Base.astro` and the table in `README.md` change in the same pull request as the feature.
- The site does not name the tech stack; a test checks this.
- No invented testimonials, logos or user counts. Label sample data "sample".

## Work

- Issues are files: `specs/<feature>/issues/<NN>-<slug>.md`. Delete an issue in the pull request that finishes it.
- Branch from `main`, open a pull request, squash merge.
