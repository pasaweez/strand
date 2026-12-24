# Strand: first release

Rewritten on 24 Dec 2026 from an earlier private spec. Words in capitals are defined in [CONTEXT.md](../../CONTEXT.md).

## Problem

Popular shorteners limit new links on the free plan, put an ad page before the destination, and charge for your own domain. Bitly's free plan had 5 new links a month and an ad page, and a custom domain started at $29 a month ([bitly.com/pages/pricing](https://bitly.com/pages/pricing), September 2026). People who print QR codes cannot change the address later, so they feel held hostage.

## Who it is for

- **Small online sellers** who share product links in chats and posts, mostly from a phone.
- **Shops that print QR codes** on menus and packages.
- **Marketers and small agencies** who want links on their own domain and click counts to show a client.

These are assumptions. Nobody has interviewed users yet.

## Promises

1. No ad page before a redirect, on any Plan.
2. Unlimited Links on every Plan.
3. Links keep working after a downgrade or cancel.
4. Past the click limit, redirects never stop. Only reports pause.

## Scope

| Feature | Requirement | State |
|---|---|---|
| Accounts | Google sign-in, one Workspace per person | Done |
| Short links | Random or custom slug, edit, delete, tags, search | Partial: create and list only. [Issue 03](issues/03-manage-links.md) |
| Short domain | Free Links on a shared domain | Code done, no domain. [Issue 01](issues/01-production-deploy.md) |
| Custom domain | One on Free, by CNAME, automatic HTTPS | Missing. [06](issues/06-connect-custom-domain.md), [07](issues/07-links-on-custom-domain.md) |
| QR codes | PNG and SVG, encodes `?s=qr` | Missing. [Issue 04](issues/04-qr-download.md) |
| Analytics | Clicks and Scans by day, country, device, referrer | Partial: recorded, no reports. [08](issues/08-analytics-page.md), [09](issues/09-tracked-click-limit.md) |
| UTM builder | Add tags, save presets | Missing. [Issue 05](issues/05-utm-builder.md) |
| Abuse protection | Check on create, rate limit, reports, suspension, rescan | Partial. [10](issues/10-report-page.md), [11](issues/11-enforce-suspension.md), [12](issues/12-daily-rescan.md) |
| Plans | Free in use; paid Plans record an Upgrade intent | Partial: prices on the site only. [Issue 14](issues/14-plans-page.md) |
| Language | English | Done |

Out of scope: payments, team seats, bulk import, link-in-bio pages, A/B tests, native apps. The public API and MCP server have [their own spec](../api-mcp/spec.md).

## Plans

Planned limits. Only Free is in use, and nothing is for sale. `packages/core/src/plans/index.ts` holds the numbers.

| Plan | Monthly | Yearly | Custom domains | Tracked clicks a month | Seats | History |
|---|---|---|---|---|---|---|
| Free | $0 | $0 | 1 | 5,000 | 1 | 30 days |
| Starter | $5 | $50 | 3 | 50,000 | 1 | 1 year |
| Pro | $15 | $150 | 10 | 250,000 | 3 | 1 year |
| Agency | $45 | $450 | 50 | 1,000,000 | 10 | 2 years |

## Quality targets

Not measured yet.

- Redirect p95 under 50 ms at the edge.
- An edit reaches visitors within 60 seconds.
- A new user copies a working link in under 60 seconds.
- The dashboard meets WCAG 2.1 AA.
- No raw IP address is stored.

## Order of work

Edit comes before QR, because a dynamic QR code needs a destination that can change. Then QR download, then a real deploy. Do the two small safety faults (issues 10 and 11) before any public deploy.
