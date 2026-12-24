# Connect a Custom domain

There is no `custom_domains` table and no Cloudflare for SaaS code.

## Done when

- [ ] Only subdomains are accepted. The Short domain, the site and the app hosts are refused.
- [ ] The Plan limit comes from `plans`.
- [ ] The owner sees the exact CNAME to add, and the status moves from pending to active.
- [ ] A hostname connected to another Workspace is refused.
- [ ] The Cloudflare for SaaS API is a port with a fake.

## Blocked by

[01](01-production-deploy.md)
