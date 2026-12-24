# Edit, delete, tag and search Links

The API can only create and list Links (`apps/app/src/worker/links.ts`). The `links` table already has a `tags` column and a `deleted` status.

## Done when

- [ ] `PATCH /api/links/:id` changes the destination and tags only. A new destination gets a safety check.
- [ ] `DELETE /api/links/:id` marks the Link deleted. Its host and slug are never used again.
- [ ] Each edit and delete writes an audit entry in the same `batch()`.
- [ ] Search matches slug, destination or tag, and paging still works.
- [ ] A test shows the redirect follows an edit after 60 seconds.
- [ ] A suspended Workspace gets `workspace_suspended` on each of these writes, as `createLink` does.

## Blocked by

None
