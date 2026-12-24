# Deploy to production

CI runs tests but nothing deploys. The config has placeholders for the domains, the D1 id, the Google client and the Turnstile key.

The owner must first choose the Cloudflare account ([ADR 0003](../../../docs/adr/0003-cloudflare-account.md)), buy the Short domain with auto-renew on ([ADR 0002](../../../docs/adr/0002-short-links-on-separate-xyz-domain.md)), and create the Google OAuth client.

## Done when

- [ ] The pipeline follows [ADR 0004](../../../docs/adr/0004-turborepo-task-runner.md): tests, then migrations, then deploy.
- [ ] A failing test stops the pipeline before any migration.
- [ ] All placeholders in the three `wrangler.jsonc` files and both `config.ts` files are real values.
- [ ] Privacy and Terms name a real operator and a contact email.
- [ ] A Link on the Short domain redirects over HTTPS.
- [ ] The rollback steps are written down.

## Blocked by

[10](10-report-page.md) and [11](11-enforce-suspension.md)
