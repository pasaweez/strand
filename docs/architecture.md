# Architecture

Parts marked *planned* are not built. Limits and prices of outside services were read in September 2026; check them again before you rely on them.

## Principles

1. **The redirect stands alone.** It needs only the cache, the database and a click write that nobody waits for. The dashboard can be down while links keep working.
2. **One deep core, thin Workers.** All logic is in `packages/core` ([ADR 0001](adr/0001-one-deep-core-thin-workers.md)).
3. **Do heavy work once and keep the result.** Safety verdicts are cached for 7 days. Clicks will roll up into one row per Link per day (*planned*).
4. **No servers.** Everything is billed per use, so an idle month costs nothing apart from the domain.

## Parts

```mermaid
flowchart LR
    V[Visitor] --> R[Redirect Worker]
    R --> C[(Cache API)]
    R --> D[(D1)]
    R --> AE[(Analytics Engine)]
    U[Owner] --> A[App Worker<br/>dashboard, /api, /auth]
    A --> D
    A --> X[Google OAuth, Web Risk,<br/>Turnstile]
    S[Site<br/>static pages] -. shorten box .-> A
```

| Part | Job |
|---|---|
| `apps/redirect` | Look up Link host and slug, answer with a 302 or a status page, record the Click |
| `apps/app` | React dashboard as static assets. Hono for `/api/*` and `/auth/*` |
| `apps/site` | Static marketing pages, no server code |
| `packages/core` | Domain logic, D1 schema, queries, migrations |

## Redirect

```mermaid
sequenceDiagram
    participant V as Visitor
    participant R as Redirect Worker
    participant C as Cache API
    participant D as D1
    participant A as Analytics Engine
    V->>R: GET /sale
    R->>C: host + slug
    alt no fresh copy
        R->>D: read the Link
        R->>C: save it
    end
    R-->>V: 302 to the destination
    R-)A: one data point, after the response
```

- A cached copy is fresh for 60 seconds, so an edit will reach visitors within 60 seconds.
- An older copy is kept for 7 days and served only when D1 cannot answer.
- With no copy and no database, the visitor gets a "temporarily unavailable" page.
- `?s=qr` marks a Scan. It is recorded and never passed on.
- The IP address is not stored. Country and city come from Cloudflare's request data.

## Create a Link

1. The client sends a destination and an optional slug.
2. Core refuses a suspended Workspace. Then it checks the slug and the address, then the New Workspace rate limit, then whether a custom slug is taken.
3. Core checks its own blocklist, then looks for a verdict from the last 7 days. If there is none, it asks Google Web Risk.
4. If Web Risk cannot answer, the Link is refused with "try again".
5. The Link and its audit entry are written in one `batch()`. A unique index on host and slug settles a race.

## Data

One D1 database. `packages/core/src/db/schema.ts` is the source.

| Table | State | Holds |
|---|---|---|
| `users` | Built | One row per person, by Google id |
| `workspaces` | Built | Owner, plan, status |
| `links` | Built | Host, slug, destination, status, tags |
| `url_checks` | Built | Safety verdicts by URL hash |
| `audit_log` | Built | Who changed what |
| `custom_domains` | Planned | Hostnames and their status |
| `abuse_reports` | Planned | Reports from the public |
| `usage_monthly` | Planned | Tracked clicks per Workspace and month |
| `upgrade_intents` | Planned | Interest in paid Plans |
| `link_daily` | Planned | Clicks and Scans per Link and day |

## Daily rollup (planned)

Analytics Engine keeps raw clicks for 3 months. A daily job will write one row per Link per day into D1, with counts by country, device and referrer. Reports will read today from Analytics Engine and older days from D1.

## Free-plan limits that matter

| Limit | Free allowance | What happens |
|---|---|---|
| Worker requests | 100,000 a day | Redirects fail until 00:00 UTC. This is the first limit a shortener hits |
| Analytics Engine writes | 100,000 a day | Clicks are lost, redirects still work |
| D1 rows read / written | 5M / 100,000 a day | New Links fail; cached Links still work for a while |
| Custom hostnames | 100 | Later ones cost money |
| Web Risk lookups | 100,000 a month | Later ones cost money |

So the plan is Workers Paid before a public launch, and an alert at 60% of each limit.

## Trade-offs

| Choice | Price | Way out |
|---|---|---|
| Most parts on Cloudflare | One vendor | Hono runs on Node. D1 is SQLite |
| Cache API in front of D1, not KV | The cache is per data center | D1 read replicas |
| Signed-cookie sessions, no database read | A session cannot be revoked before 30 days | [Issue 13](../specs/launch/issues/13-revoke-sessions.md) |
| Analytics Engine for clicks | It may sample at high volume | Archive raw clicks elsewhere |
