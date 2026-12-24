# Fault: a suspended Workspace can still create Links

`workspaces.status` can be `suspended`, but nothing reads it. `createLink` in `packages/core/src/links/index.ts` and `requireSession` in `apps/app/src/worker/session.ts` both skip it.

## Done when

- [ ] A suspended Workspace can sign in and sees a notice, but every write returns `workspace_suspended`.
- [ ] Suspending a Workspace suspends its active Links in the same `batch()`, with audit entries.
- [ ] Tests cover both.

## Blocked by

None
