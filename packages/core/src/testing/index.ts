// Test-only helpers. Apps must never import this subpath outside their tests.
import { eq } from "drizzle-orm";
import type { Clock } from "../clock.ts";
import { db } from "../db/client.ts";
import { links, users, workspaces, type LinkStatus, type WorkspaceStatus } from "../db/schema.ts";

export { auditEntries, type AuditEntry } from "../audit/index.ts";
export { fakeClickWriter, type FakeClickWriter } from "../analytics/fake.ts";
export {
  fakeTurnstile,
  fakeWebRisk,
  type FakeBotCheck,
  type FakeWebRisk,
} from "../safety/fake.ts";
export { fakeGoogleOAuth, type FakeGoogleOAuth } from "../workspaces/fake.ts";

/**
 * A Link host no other test uses. D1 and the Cache API are shared by every
 * test in a file, so each test seeds its own host.
 */
export function uniqueHost() {
  return `t-${crypto.randomUUID()}.example`;
}

/**
 * A D1 binding that fails every call, to simulate an outage. D1 is otherwise
 * tested for real; this stand-in exists only for the failure path.
 */
export function failingD1(): D1Database {
  const fail = () => {
    throw new Error("D1 unavailable (fake)");
  };
  return { prepare: fail, batch: fail, exec: fail, dump: fail, withSession: fail } as D1Database;
}

export interface FakeClock extends Clock {
  advance(ms: number): void;
  set(ms: number): void;
}

/** Mon 28 Sep 2026, 10:00 Bangkok. Default start for fake clocks and seeded rows. */
export const TEST_START = Date.UTC(2026, 8, 28, 3, 0, 0);

export function fakeClock(start = TEST_START): FakeClock {
  let current = start;
  return {
    now: () => current,
    advance: (ms) => {
      current += ms;
    },
    set: (ms) => {
      current = ms;
    },
  };
}

export interface SeedLinkInput {
  host: string;
  slug: string;
  destination: string;
  status?: LinkStatus;
  now?: number;
}

export interface SeededLink {
  id: string;
  workspaceId: string;
}

/** Inserts a user, their Workspace and one Link. */
export async function seedLink(d1: D1Database, input: SeedLinkInput): Promise<SeededLink> {
  const now = input.now ?? TEST_START;
  const userId = crypto.randomUUID();
  const workspaceId = crypto.randomUUID();
  const linkId = crypto.randomUUID();
  const d = db(d1);
  await d.batch([
    d.insert(users).values({
      id: userId,
      email: `${userId}@example.com`,
      name: "Test user",
      googleId: `google-${userId}`,
      createdAt: now,
    }),
    d.insert(workspaces).values({
      id: workspaceId,
      ownerUserId: userId,
      name: "Test workspace",
      createdAt: now,
    }),
    d.insert(links).values({
      id: linkId,
      workspaceId,
      host: input.host.toLowerCase(),
      slug: input.slug,
      destination: input.destination,
      status: input.status ?? "active",
      createdAt: now,
      updatedAt: now,
    }),
  ]);
  return { id: linkId, workspaceId };
}

/** Changes a Link's destination directly in D1, bypassing the edit flow. */
export async function setLinkDestination(d1: D1Database, linkId: string, destination: string) {
  await db(d1).update(links).set({ destination }).where(eq(links.id, linkId));
}

/** Changes a Link's status directly in D1, bypassing the edit and delete flows. */
export async function setLinkStatus(d1: D1Database, linkId: string, status: LinkStatus) {
  await db(d1).update(links).set({ status }).where(eq(links.id, linkId));
}

/** Changes a Workspace's status directly in D1. */
export async function setWorkspaceStatus(
  d1: D1Database,
  workspaceId: string,
  status: WorkspaceStatus,
) {
  await db(d1).update(workspaces).set({ status }).where(eq(workspaces.id, workspaceId));
}
