import { and, eq } from "drizzle-orm";
import type { Clock } from "../clock.ts";
import { db } from "../db/client.ts";
import { links, type LinkStatus } from "../db/schema.ts";

/** Edits reach redirects within this window. */
const FRESH_FOR_MS = 60_000;
/** Physical lifetime of a cache entry, so a stale entry is still there if D1 fails. */
const CACHE_LIFETIME_S = 7 * 24 * 60 * 60;
const FRESH_UNTIL_HEADER = "X-Fresh-Until";

export interface ResolvedLink {
  id: string;
  workspaceId: string;
  destination: string;
  status: LinkStatus;
}

/** A Link found by Link host + slug, or null when there is none. */
export type LookupResult = { link: ResolvedLink | null };

interface CachedLookup {
  result: LookupResult;
  freshUntil: number;
}

// The key only has to be a unique URL; it is never fetched.
function cacheKey(host: string, slug: string) {
  return `https://lookup.strand.internal/v1/${host}/${slug}`;
}

async function readCache(key: string): Promise<CachedLookup | null> {
  try {
    const hit = await caches.default.match(key);
    if (!hit) return null;
    const freshUntil = Number(hit.headers.get(FRESH_UNTIL_HEADER));
    if (!Number.isFinite(freshUntil)) return null;
    return { result: await hit.json<LookupResult>(), freshUntil };
  } catch {
    // A failed read or a corrupt entry counts as a miss; the D1 read overwrites it.
    return null;
  }
}

function writeCache(key: string, result: LookupResult, freshUntil: number) {
  return caches.default.put(
    key,
    new Response(JSON.stringify(result), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": `max-age=${CACHE_LIFETIME_S}`,
        [FRESH_UNTIL_HEADER]: String(freshUntil),
      },
    }),
  );
}

async function readD1(d1: D1Database, host: string, slug: string): Promise<LookupResult> {
  const row = await db(d1)
    .select({
      id: links.id,
      workspaceId: links.workspaceId,
      destination: links.destination,
      status: links.status,
    })
    .from(links)
    .where(and(eq(links.host, host), eq(links.slug, slug)))
    .get();
  return { link: row ?? null };
}

/**
 * Looks up a Link by Link host + slug: the Cache API first, then D1.
 * Hits and misses are both cached, fresh for FRESH_FOR_MS. If D1 fails, a
 * stale entry is served (stale-if-error); with no entry, the Link is
 * "unavailable".
 */
export async function lookupLink(
  d1: D1Database,
  clock: Clock,
  ctx: ExecutionContext,
  host: string,
  slug: string,
): Promise<LookupResult | "unavailable"> {
  const key = cacheKey(host, slug);
  const cached = await readCache(key);
  const now = clock.now();
  if (cached && cached.freshUntil > now) return cached.result;

  let result: LookupResult;
  try {
    result = await readD1(d1, host, slug);
  } catch (error) {
    // Only the error's message: the request and its IP headers are never logged.
    console.error("Link lookup failed:", error instanceof Error ? error.message : "unknown error");
    // The stale entry is not re-cached, so the next request tries D1 again.
    return cached ? cached.result : "unavailable";
  }
  ctx.waitUntil(writeCache(key, result, now + FRESH_FOR_MS));
  return result;
}
