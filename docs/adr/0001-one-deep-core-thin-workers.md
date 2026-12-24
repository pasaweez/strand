# One deep core package; Workers are thin adapters

Strand deploys three Workers: `apps/redirect`, `apps/app` and `apps/site`. They are split by how they fail, not by domain area. The redirect must keep working when everything else is down, while the dashboard, API and scheduled jobs fail together as far as a user can tell. All domain logic lives in one package, `packages/core`, which also owns the D1 schema, migrations and queries. No app touches D1 tables directly; each app only calls `core` through a small interface (for example `handleRedirect(request, env, ctx)`, or `recordClick` for analytics). We chose this over one Worker per domain area (links, analytics, custom domains) because everything shares one D1 database and one maintainer, so per-area services would add network hops, versioned contracts and deploy ordering without isolating any failure.

## Consequences

- Contracts that fail silently, such as the Analytics Engine data-point layout, are private to one `core` module, so the code that writes them and the code that reads them change in the same file.
- Seams with two adapters (real plus fake) exist only for true external services: Web Risk, Google OAuth, Turnstile and Analytics Engine today, and Cloudflare for SaaS when Custom domains are built. D1 and the Cache API are tested for real through Miniflare.
- Splitting a Worker later (admin, public API `/v1`, jobs) means adding another thin adapter; no logic has to move.
