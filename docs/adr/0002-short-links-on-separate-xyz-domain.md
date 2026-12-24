# Short links on a separate cheap domain, served forever

Strand's short links (the Short domain) live on their own cheap domain, for example a numeric `.xyz`. The site and the app live on a different domain. The short domain carries the reputation risk of a public shortener: if it gets blocklisted, the site and the app stay clean. A numeric `.xyz` looks less trustworthy than a readable name on a better TLD, and we accepted that because cost wins for a free project. Printed QR codes pin a Link host forever, so the redirect Worker serves every host that appears in the `links` table, for good. `SHORT_DOMAIN` only picks the host for new Links, and a move to another domain keeps the old hosts routed.

No domain is bought yet. The repo uses placeholders: `short-domain.invalid`, `strand.example` and `app.strand.example`.

## Consequences

- The short domain must never lapse, so buy it with auto-renew on. A re-registered expired domain would hijack every printed QR code.
- The short domain's zone is also the Cloudflare for SaaS zone that customer Custom domains point their CNAME at.
