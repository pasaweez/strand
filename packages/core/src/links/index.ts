import { and, desc, eq, lt, ne, or } from "drizzle-orm";
import { writeAuditEntry } from "../audit/index.ts";
import type { Clock } from "../clock.ts";
import { db, type Db } from "../db/client.ts";
import { links, workspaces, type LinkStatus } from "../db/schema.ts";
import { checkDestination, type BlockReason } from "../safety/destination.ts";
import { newWorkspaceRetryAt } from "../safety/new-workspace.ts";
import type { WebRisk } from "../safety/web-risk.ts";
import { comparableHost, normalizeDestination } from "./destination.ts";
import { isReservedSlug, isValidSlug, randomSlug } from "./slug.ts";

export interface LinkView {
  id: string;
  host: string;
  slug: string;
  /** The Link itself, as people share it. */
  url: string;
  destination: string;
  status: LinkStatus;
  createdAt: number;
}

export interface CreateLinkDeps {
  d1: D1Database;
  clock: Clock;
  webRisk: WebRisk;
  /** The Short domain's hostname: the Link host of new Links. */
  shortDomain: string;
  blockedHosts: readonly string[];
  /** Test-only: where random slugs come from. */
  randomSlug?: () => string;
}

export interface CreateLinkInput {
  destination: string;
  /** A custom slug; without one, a random slug is chosen. */
  slug?: string;
}

/** Who is creating the Link. */
export interface Creator {
  userId: string;
  workspaceId: string;
}

export type CreateLinkError =
  | { code: "workspace_suspended" }
  | { code: "invalid_destination" }
  | { code: "slug_invalid"; reason: "format" | "reserved" }
  | { code: "slug_taken" }
  | { code: "destination_blocked"; reason: BlockReason }
  | { code: "check_unavailable" }
  /** A New Workspace created Links too fast; it may create the next at `retryAt`. */
  | { code: "rate_limited"; retryAt: number };

export type CreateLinkResult = { ok: true; link: LinkView } | { ok: false; error: CreateLinkError };

/** Random slugs that collide are drawn again, up to this many times in all. */
const RANDOM_SLUG_ATTEMPTS = 5;

/**
 * Creates a Link on the Short domain once its destination passes the safety
 * check, so no Link goes live unchecked, and within the New Workspace rate
 * limit. The Link and its audit log entry are written in one `batch()`.
 * A suspended Workspace creates nothing.
 */
export async function createLink(
  deps: CreateLinkDeps,
  creator: Creator,
  input: CreateLinkInput,
): Promise<CreateLinkResult> {
  const d = db(deps.d1);
  // First, so a suspended Workspace always gets the same answer and spends no
  // Web Risk lookups.
  const workspace = await d
    .select({ status: workspaces.status })
    .from(workspaces)
    .where(eq(workspaces.id, creator.workspaceId))
    .get();
  if (workspace?.status === "suspended") return failure({ code: "workspace_suspended" });

  const customSlug = input.slug;
  if (customSlug !== undefined) {
    // Reserved first: some reserved slugs (`favicon.ico`) also fail the pattern.
    if (isReservedSlug(customSlug)) return failure({ code: "slug_invalid", reason: "reserved" });
    if (!isValidSlug(customSlug)) return failure({ code: "slug_invalid", reason: "format" });
  }

  const destination = normalizeDestination(input.destination);
  if (!destination) return failure({ code: "invalid_destination" });

  const now = deps.clock.now();
  // After the input checks, so a bad input isn't told to wait, and before
  // the safety check, so a Workspace over the limit spends no Web Risk lookups.
  const retryAt = await newWorkspaceRetryAt(d, creator.workspaceId, now);
  if (retryAt !== null) return failure({ code: "rate_limited", retryAt });

  const host = comparableHost(deps.shortDomain);
  // A destination on a Link host would chain one Link into another.
  if (await isLinkHost(d, host, comparableHost(destination.hostname))) {
    return failure({ code: "invalid_destination" });
  }
  // Checked before the safety check to spare a Web Risk lookup; the unique
  // index still decides a race.
  if (customSlug !== undefined && (await slugExists(d, host, customSlug))) {
    return failure({ code: "slug_taken" });
  }

  const check = await checkDestination(deps, destination.href);
  if (check === "unavailable") return failure({ code: "check_unavailable" });
  if (check.verdict === "blocked") {
    return failure({ code: "destination_blocked", reason: check.reason });
  }

  const nextRandomSlug = deps.randomSlug ?? randomSlug;
  const attempts = customSlug === undefined ? RANDOM_SLUG_ATTEMPTS : 1;
  for (let attempt = 1; ; attempt++) {
    const row = {
      id: crypto.randomUUID(),
      workspaceId: creator.workspaceId,
      host,
      slug: customSlug ?? nextRandomSlug(),
      destination: destination.href,
      status: "active" as const,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await d.batch([
        d.insert(links).values(row),
        writeAuditEntry(d, {
          actor: `user:${creator.userId}`,
          action: "link.create",
          target: `link:${row.id}`,
          at: now,
        }),
      ]);
      return { ok: true, link: toView(row) };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      if (customSlug !== undefined) return failure({ code: "slug_taken" });
      if (attempt >= attempts) throw new Error("No free random slug after several attempts");
    }
  }
}

export interface LinkPage {
  links: LinkView[];
  /** Pass back to get the next page; null on the last page. */
  nextCursor: string | null;
}

const PAGE_SIZE = 25;

/**
 * A Workspace's Links, newest first, one page at a time. Deleted Links are
 * left out. "invalid_cursor" when `cursor` isn't one this function returned.
 */
export async function listLinks(
  d1: D1Database,
  workspaceId: string,
  options: { cursor?: string } = {},
): Promise<LinkPage | "invalid_cursor"> {
  let after: Cursor | undefined;
  if (options.cursor !== undefined) {
    const decoded = decodeCursor(options.cursor);
    if (!decoded) return "invalid_cursor";
    after = decoded;
  }
  const rows = await db(d1)
    .select({
      id: links.id,
      host: links.host,
      slug: links.slug,
      destination: links.destination,
      status: links.status,
      createdAt: links.createdAt,
    })
    .from(links)
    .where(
      and(
        eq(links.workspaceId, workspaceId),
        ne(links.status, "deleted"),
        after &&
          or(
            lt(links.createdAt, after.createdAt),
            and(eq(links.createdAt, after.createdAt), lt(links.id, after.id)),
          ),
      ),
    )
    .orderBy(desc(links.createdAt), desc(links.id))
    .limit(PAGE_SIZE + 1);
  const page = rows.slice(0, PAGE_SIZE);
  const last = page.at(-1);
  return {
    links: page.map(toView),
    nextCursor: rows.length > PAGE_SIZE && last ? encodeCursor(last) : null,
  };
}

function failure(error: CreateLinkError): CreateLinkResult {
  return { ok: false, error };
}

function toView(row: Omit<LinkView, "url">): LinkView {
  const { id, host, slug, destination, status, createdAt } = row;
  return { id, host, slug, url: `https://${host}/${slug}`, destination, status, createdAt };
}

/** Whether Strand serves `hostname` as a Link host: the Short domain, or any host that has Links. */
async function isLinkHost(d: Db, shortDomain: string, hostname: string): Promise<boolean> {
  if (hostname === shortDomain) return true;
  const row = await d.select({ id: links.id }).from(links).where(eq(links.host, hostname)).get();
  return row !== undefined;
}

async function slugExists(d: Db, host: string, slug: string): Promise<boolean> {
  const row = await d
    .select({ id: links.id })
    .from(links)
    .where(and(eq(links.host, host), eq(links.slug, slug)))
    .get();
  return row !== undefined;
}

/** D1's unique-index error. Drizzle wraps it, so the causes are searched too. */
function isUniqueViolation(error: unknown): boolean {
  for (let e: unknown = error; e instanceof Error; e = e.cause) {
    if (e.message.includes("UNIQUE constraint failed")) return true;
  }
  return false;
}

interface Cursor {
  createdAt: number;
  id: string;
}

function encodeCursor({ createdAt, id }: Cursor): string {
  return btoa(`${createdAt}:${id}`);
}

function decodeCursor(cursor: string): Cursor | null {
  let text: string;
  try {
    text = atob(cursor);
  } catch {
    return null;
  }
  const [createdAt, id] = text.split(":");
  if (!id || !/^\d+$/.test(createdAt ?? "")) return null;
  return { createdAt: Number(createdAt), id };
}
