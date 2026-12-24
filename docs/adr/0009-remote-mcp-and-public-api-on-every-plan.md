# Remote MCP and the public API on every Plan

On 27 Sep 2026 Strand planned its MCP server and public REST API `/v1`, both still after launch. The MCP server is remote (Streamable HTTP at `/mcp`), not a local npm package, so AI assistants on the web can connect by URL. Both are open on every Plan, Free included, and Plans differ by API rate limit instead of "API access". With payments closed, a Starter-only API would be a finished feature nobody can use. This overrides an earlier plan that sold "API access" from Starter.

## Decisions

- **Where:** `/mcp`, `/v1/*`, `/oauth/*` and `/.well-known/oauth-*` live in `apps/app`, next to the Google sign-in and session that the OAuth consent page needs. They are thin adapters over `@strand/core` (ADR 0001). `apps/redirect` is untouched.
- **Auth:** `/mcp` accepts OAuth, where Strand is the authorization server and a consent grant makes a Connected app, and also `Authorization: Bearer <API key>`. `/v1` accepts API keys. Both resolve to one Workspace.
- **Access levels:** each API key and Connected app is either "Read" or "Read and write", chosen at creation or consent.
- **Operations (the same on MCP and `/v1`):**
  - create a Link
  - list and search Links
  - get a Link
  - update a Link's destination and UTM
  - get Link stats, within Tracked clicks and the Plan's history
  - get a Link's QR code
  - list Custom domains, read only

  Web Risk, New Workspace limits and slug rules apply exactly as in the dashboard.
- **No delete, no slug change, no Custom domain changes** through MCP or `/v1`. Each can break printed QR codes or every Link on a host, and a mistaken AI action can't be undone. They stay in the dashboard.
- **Rate limits** per Workspace, shared by all its API keys and Connected apps across `/mcp` and `/v1`: Free 30/min and 1,000/day, Starter 120/min and 10,000/day, Pro 300/min and 50,000/day, Agency 600/min and 200,000/day. Over the limit the response is 429 with `Retry-After`. Redirects are never affected.
- Every write through an API key or Connected app goes to `audit_log`, naming which one did it.

## Consequences

- Public copy says "API and MCP on every plan", and says it is not ready until it is. "MCP" may appear in public copy: it names a protocol users look for, not the stack.
- Starter's selling points become more Custom domains, more Tracked clicks, longer history and higher API limits.
