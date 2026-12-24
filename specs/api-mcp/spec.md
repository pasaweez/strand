# Public API and MCP server

Planned for after the first release. The decision and its reasons are in [ADR 0009](../../docs/adr/0009-remote-mcp-and-public-api-on-every-plan.md). Nothing here is built.

## Problem

An owner can only create and read Links in the dashboard. Developers want to create Links from code. People who work with an AI assistant want to say "shorten this" without switching apps.

## Operations

The API and the MCP server offer the same seven operations, as thin adapters over `packages/core`.

| MCP tool | API | Access |
|---|---|---|
| `create_link` | `POST /v1/links` | Read and write |
| `list_links` | `GET /v1/links` | Read |
| `get_link` | `GET /v1/links/:id` | Read |
| `update_link` | `PATCH /v1/links/:id` (destination and UTM only) | Read and write |
| `get_link_stats` | `GET /v1/links/:id/stats` | Read |
| `get_qr_code` | `GET /v1/links/:id/qr` | Read |
| `list_custom_domains` | `GET /v1/custom-domains` | Read |

There is no delete, no slug change and no Custom domain change. Each can break printed QR codes, and an assistant's mistake cannot be undone.

## Rules

- Errors are JSON: `{ error: { code, message } }`. 401 for a missing or revoked secret, 403 for a write with Read access, 429 with `Retry-After` over a limit.
- Secrets are stored as hashes and shown once.
- Every write names its API key or Connected app in `audit_log`.
- A suspended Workspace's secrets stop working.
- `/v1` and `/mcp` use Bearer tokens, never cookies.
- Redirects never depend on any of this.

## Open question

`@cloudflare/workers-oauth-provider` keeps its state in KV, and Strand uses only D1. Choose at the start of [issue 05](issues/05-oauth-connected-apps.md): add one KV namespace, or keep OAuth state in D1 with our own code.
