# Fault: the "Report abuse" link goes nowhere

Every status page of the redirect Worker links to `/report` on the app (`packages/core/src/redirect/index.ts`). The app has no such route, so a visitor sees "Page not found".

## Done when

- [ ] A public page takes the address, a reason and optional details, behind Turnstile.
- [ ] `POST /api/reports` stores the report.
- [ ] A test opens the link from a status page and finds the form.

## Blocked by

None
