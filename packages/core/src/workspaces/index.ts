import { and, asc, eq, notExists, sql } from "drizzle-orm";
import type { Clock } from "../clock.ts";
import { db } from "../db/client.ts";
import { users, workspaces, type Plan, type WorkspaceStatus } from "../db/schema.ts";
import { planLimits, type PlanLimits } from "../plans/index.ts";
import type { GoogleProfile } from "./google.ts";

export {
  googleOAuth,
  type AuthorizationRequest,
  type CodeExchange,
  type GoogleOAuth,
  type GoogleProfile,
} from "./google.ts";

/** Who a session belongs to. At launch, one person has exactly one Workspace. */
export interface SignedIn {
  userId: string;
  workspaceId: string;
}

export interface WorkspaceOwner {
  user: { id: string; name: string; email: string };
  workspace: { id: string; name: string; plan: Plan; status: WorkspaceStatus };
  limits: PlanLimits;
}

/**
 * Upserts the user by Google id. On their first sign-in it also creates their
 * Workspace, on the Free Plan and named after them. One `batch()`, so a user
 * never exists without a Workspace, and two racing first sign-ins still make
 * only one.
 */
export async function signIn(
  d1: D1Database,
  clock: Clock,
  profile: GoogleProfile,
): Promise<SignedIn> {
  const d = db(d1);
  const now = clock.now();
  const { googleId, email, name } = profile;
  const [, , signedIn] = await d.batch([
    d
      .insert(users)
      .values({ id: crypto.randomUUID(), email, name, googleId, createdAt: now })
      .onConflictDoUpdate({ target: users.googleId, set: { email, name } }),
    // Selects the new Workspace's row only while the user owns none. Drizzle
    // inserts the selected fields in the table's column order, so keep it.
    d.insert(workspaces).select(
      d
        .select({
          id: sql`${crypto.randomUUID()}`.as("id"),
          ownerUserId: users.id,
          name: users.name,
          plan: sql`${"free" satisfies Plan}`.as("plan"),
          status: sql`${"active" satisfies WorkspaceStatus}`.as("status"),
          createdAt: sql`${now}`.as("created_at"),
        })
        .from(users)
        .where(
          and(
            eq(users.googleId, googleId),
            notExists(
              d
                .select({ id: workspaces.id })
                .from(workspaces)
                .where(eq(workspaces.ownerUserId, users.id)),
            ),
          ),
        ),
    ),
    // Batch results come back keyed by column name, so no two selected
    // columns may share a name (users.id and workspaces.id would).
    d
      .select({ userId: workspaces.ownerUserId, workspaceId: workspaces.id })
      .from(workspaces)
      .innerJoin(users, eq(users.id, workspaces.ownerUserId))
      .where(eq(users.googleId, googleId))
      .orderBy(asc(workspaces.createdAt))
      .limit(1),
  ]);
  const [row] = signedIn;
  if (!row) throw new Error("Sign-in wrote no Workspace");
  return row;
}

/** The signed-in user, their Workspace and its Plan limits; null if either is gone. */
export async function loadWorkspaceOwner(
  d1: D1Database,
  { userId, workspaceId }: SignedIn,
): Promise<WorkspaceOwner | null> {
  const row = await db(d1)
    .select({
      user: { id: users.id, name: users.name, email: users.email },
      workspace: {
        id: workspaces.id,
        name: workspaces.name,
        plan: workspaces.plan,
        status: workspaces.status,
      },
    })
    .from(workspaces)
    .innerJoin(users, eq(users.id, workspaces.ownerUserId))
    .where(and(eq(workspaces.id, workspaceId), eq(users.id, userId)))
    .get();
  return row ? { ...row, limits: planLimits(row.workspace.plan) } : null;
}
