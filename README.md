# Strand

A link shortener, built in public by [pasaweez](https://github.com/pasaweez). Short links you own: no ad pages, no monthly link cap.

Status: in development, not deployed. **Custom domains, QR codes and analytics are not ready yet.**

<p align="center"><img src="docs/showcase/create-link.gif" width="800" alt="The dashboard with two sample links: click Create link, type a destination and the back-half menu, create it, and see the new link at the top of the list."></p>

<p align="center">Recorded on a local computer with sample data; the sign-in session and the safety check answer were faked.</p>

## What works

| Feature | State |
|---|---|
| Sign in with Google, one Workspace per person | Works |
| Create a link with a random or custom slug, list links | Works. No edit, delete, tags or search |
| Redirect, with a 60-second edge cache and a saved copy when the database fails | Works |
| Safety check on every new link (Google Web Risk) | Works. No daily rescan |
| Record clicks and QR scans, with no cookies and no IP address | Works. No reports page |
| Custom domains | Not built |
| QR code download | Not built |
| UTM builder | Not built |
| Paid plans | Shown as planned prices only. Nothing is for sale |

"Works" means the code and its tests work on a local machine. No public server runs Strand.

## Run it

You need Node 26 (CI uses it; 22.22.2+ and 24.15+ should also work) and pnpm 10.

```sh
pnpm install
pnpm test
pnpm typecheck
```

To run the dashboard:

```sh
cp apps/app/.dev.vars.example apps/app/.dev.vars   # then fill in the Google values
pnpm --filter @strand/app exec wrangler d1 migrations apply strand --local
pnpm --filter @strand/app dev
```

Set `GOOGLE_CLIENT_ID` to your own Google OAuth client. Creating a link also needs a Web Risk API key, because the safety check refuses a link it cannot check.

The marketing site needs no keys: `pnpm --filter @strand/site dev`.

## Code worth reading

- [`packages/core/src/redirect/lookup.ts`](packages/core/src/redirect/lookup.ts): the redirect cache. Fresh for 60 seconds, and an older copy is served when the database cannot answer.
- [`packages/core/src/safety/destination.ts`](packages/core/src/safety/destination.ts): the safety check. It refuses the link when it cannot get an answer.
- [`packages/core/src/links/index.ts`](packages/core/src/links/index.ts): a link and its audit entry in one D1 batch, with two people racing for one slug.
- [`packages/core/src/safety/new-workspace.ts`](packages/core/src/safety/new-workspace.ts): a rolling rate limit that returns the exact retry time.

## Layout

| Path | What |
|---|---|
| `apps/redirect` | Cloudflare Worker that answers short links |
| `apps/app` | Dashboard (React, shadcn/ui) and its API (Hono) in one Worker |
| `apps/site` | Marketing site (Astro, static) |
| `packages/core` | All domain logic, the D1 schema and the migrations |
| `docs/architecture.md` | How the parts fit, and the trade-offs |
| `docs/adr/` | Decisions and their reasons |
| `specs/launch/` | What the first release needs, with open issues |
| `specs/api-mcp/` | The planned public API and MCP server |
| `CONTEXT.md` | The words we use |

Domains in the config are placeholders: `short-domain.invalid`, `strand.example` and `app.strand.example`.

This repo starts from a cleaned copy of an earlier private repo. The old history, business plan and design files are not here.

## License

[MIT](LICENSE). Two folders hold third-party code under their own MIT licenses: [`apps/app/src/client/components/ui/`](apps/app/src/client/components/ui/LICENSE) from shadcn/ui, and [`apps/app/tools/avoid-ai-design/`](apps/app/tools/avoid-ai-design/LICENSE).
