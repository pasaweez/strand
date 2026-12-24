# Daily rollup and analytics page

Clicks are written to Analytics Engine (`packages/core/src/analytics/index.ts`), but nothing reads them.

## Done when

- [ ] A daily job writes one `link_daily` row per Link per day, leaves out bots, and is safe to run twice.
- [ ] `GET /api/links/:id/stats` reads old days from D1 and today from Analytics Engine, within the Plan's history.
- [ ] Only the owning Workspace can read it.
- [ ] The page shows Clicks per day, breakdowns, and Scans apart from other Clicks.

## Blocked by

None
