# Fault: a session cannot be revoked

A session is a signed cookie that lasts 30 days (`apps/app/src/worker/session.ts`). Signing out clears it in one browser only. A stolen cookie works until it expires.

## Done when

- [ ] The owner can sign out everywhere.
- [ ] An old cookie stops working after that.
- [ ] The cost is written down: this needs a database read, or a short-lived cache, on each API request.

## Blocked by

None
