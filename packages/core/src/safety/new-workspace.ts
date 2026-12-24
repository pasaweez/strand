import { and, desc, eq, gt } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { links, workspaces } from "../db/schema.ts";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** How long a Workspace stays a New Workspace. */
const NEW_WORKSPACE_PERIOD = 7 * DAY;

/** The most Links a New Workspace may create in any rolling window, shortest window first. */
const WINDOWS = [
  { length: HOUR, limit: 20 },
  { length: DAY, limit: 100 },
] as const;

/**
 * When a New Workspace may create its next Link, or null when it may create
 * one now. Every Link it created counts, deleted ones too. Checks read D1
 * without a lock, so creates racing each other can pass the limit by a few.
 */
export async function newWorkspaceRetryAt(
  d: Db,
  workspaceId: string,
  now: number,
): Promise<number | null> {
  const workspace = await d
    .select({ createdAt: workspaces.createdAt })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .get();
  // No Workspace means no Links to limit; the insert's foreign key refuses it.
  if (!workspace) return null;
  const grownUpAt = workspace.createdAt + NEW_WORKSPACE_PERIOD;
  if (now >= grownUpAt) return null;

  const longest = WINDOWS.at(-1)!;
  // Newest first, so row i is the Link whose aging-out leaves i Links in a window.
  const recent = await d
    .select({ createdAt: links.createdAt })
    .from(links)
    .where(and(eq(links.workspaceId, workspaceId), gt(links.createdAt, now - longest.length)))
    .orderBy(desc(links.createdAt))
    .limit(longest.limit);

  let retryAt: number | null = null;
  for (const { length, limit } of WINDOWS) {
    const oldestThatFills = recent[limit - 1];
    if (oldestThatFills && oldestThatFills.createdAt > now - length) {
      retryAt = Math.max(retryAt ?? 0, oldestThatFills.createdAt + length);
    }
  }
  return retryAt === null ? null : Math.min(retryAt, grownUpAt);
}
