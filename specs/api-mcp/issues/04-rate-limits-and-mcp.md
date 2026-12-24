# Rate limits per Plan, and `/mcp` with API keys

## Done when

- [ ] The limits in ADR 0009 are shared by all keys of a Workspace. The check and the count are atomic.
- [ ] Over the limit gives a 429 with the right `Retry-After`.
- [ ] `/mcp` lists the seven tools, and each acts like its API twin.
- [ ] A Read key gets a clear refusal from a write tool.

## Blocked by

[02](02-read-and-update-links.md), [03](03-stats-qr-domains.md)
