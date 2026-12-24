import { eq } from "drizzle-orm";
import type { Clock } from "../clock.ts";
import { db } from "../db/client.ts";
import { urlChecks, type UrlVerdict } from "../db/schema.ts";
import { comparableHost } from "../links/destination.ts";
import type { WebRisk } from "./web-risk.ts";

/** A Web Risk verdict is trusted for this long, then asked for again. */
const VERDICT_FRESH_FOR_MS = 7 * 24 * 60 * 60 * 1000;

export interface DestinationCheckDeps {
  d1: D1Database;
  clock: Clock;
  webRisk: WebRisk;
  /** Hostnames refused with everything under them, from configuration. */
  blockedHosts: readonly string[];
}

/** Why a destination was refused, in terms a Workspace owner can be told. */
export type BlockReason = "blocklist" | Exclude<UrlVerdict, "safe">;

export type DestinationCheck = { verdict: "safe" } | { verdict: "blocked"; reason: BlockReason };

/**
 * Whether `url` (already normalized) may be a Link's destination: the own
 * blocklist first, then the cached Web Risk verdict, then Web Risk itself.
 * "unavailable" when Web Risk can't answer, so the caller fails closed.
 */
export async function checkDestination(
  deps: DestinationCheckDeps,
  url: string,
): Promise<DestinationCheck | "unavailable"> {
  if (isBlockedHost(new URL(url).hostname, deps.blockedHosts)) {
    return { verdict: "blocked", reason: "blocklist" };
  }

  const d = db(deps.d1);
  const urlHash = await sha256(url);
  const now = deps.clock.now();
  const cached = await d
    .select({ verdict: urlChecks.verdict, checkedAt: urlChecks.checkedAt })
    .from(urlChecks)
    .where(eq(urlChecks.urlHash, urlHash))
    .get();
  if (cached && now - cached.checkedAt < VERDICT_FRESH_FOR_MS) return fromVerdict(cached.verdict);

  let verdict: UrlVerdict;
  try {
    // Several threats can match; the first in Web Risk's threat order names it.
    verdict = (await deps.webRisk.lookup(url))[0] ?? "safe";
  } catch (error) {
    // Only the message: the URL could carry someone's private data.
    console.error("Web Risk lookup failed:", error instanceof Error ? error.message : "unknown error");
    return "unavailable";
  }
  await d
    .insert(urlChecks)
    .values({ urlHash, verdict, checkedAt: now })
    .onConflictDoUpdate({ target: urlChecks.urlHash, set: { verdict, checkedAt: now } });
  return fromVerdict(verdict);
}

function fromVerdict(verdict: UrlVerdict): DestinationCheck {
  return verdict === "safe" ? { verdict } : { verdict: "blocked", reason: verdict };
}

/** Matches the host itself and every parent domain: `a.b.example` is under `example`. */
function isBlockedHost(hostname: string, blockedHosts: readonly string[]): boolean {
  const labels = comparableHost(hostname).split(".");
  // Entries may be written in Unicode; destinations are always in punycode.
  const blocked = new Set(blockedHosts.map((host) => comparableHost(new URL(`http://${host}`).hostname)));
  return labels.some((_, i) => blocked.has(labels.slice(i).join(".")));
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
