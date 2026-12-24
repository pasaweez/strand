# Fault: suspending a Workspace leaves its Links live

A suspended Workspace can sign in and sees a notice, but it can't create Links. Its existing Links still redirect, because the redirect reads only the Link's status.

Nothing in the code suspends a Workspace yet. A maintainer can only change `workspaces.status` in the D1 console, and must change the Links there too.

## Done when

- [ ] Suspending a Workspace suspends its active Links in the same `batch()`, with audit entries.
- [ ] A test covers it.

## Blocked by

None
