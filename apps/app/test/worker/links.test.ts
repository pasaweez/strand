import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { handleRedirect } from "@strand/core/redirect";
import {
  auditEntries,
  fakeClickWriter,
  fakeWebRisk,
  seedLink,
  setLinkStatus,
  setWorkspaceStatus,
  uniqueHost,
} from "@strand/core/testing";
import { describe, expect, it } from "vitest";
import { browser, person, type Browser } from "./http.ts";
import { sampleLinkPage, shapeOf } from "./responses.ts";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

interface LinkBody {
  id: string;
  host: string;
  slug: string;
  url: string;
  destination: string;
  status: string;
  createdAt: number;
}

interface ErrorBody {
  error: { code: string; message: string; reason?: string };
}

async function signedIn(options: Parameters<typeof browser>[0] = {}) {
  const b = browser(options);
  await b.signIn(person());
  return b;
}

function create(b: Browser, body: unknown) {
  return b.fetch("/api/links", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** Signed in to a Workspace that is no longer a New Workspace, so it can create Links in bulk. */
async function signedInPastNewWorkspace() {
  const b = await signedIn();
  b.clock.advance(7 * DAY);
  return b;
}

async function created(b: Browser, body: unknown): Promise<LinkBody> {
  const response = await create(b, body);
  expect(response.status).toBe(201);
  return (await response.json<{ link: LinkBody }>()).link;
}

/** A destination no other test uses, so the verdict cache starts empty for it. */
function destination(path = "") {
  return `https://example.com/${crypto.randomUUID()}${path}`;
}

describe("POST /api/links", () => {
  it("creates a Link on the Short domain that the Redirect Worker follows", async () => {
    const b = await signedIn();
    const target = destination("?lang=th");

    const link = await created(b, { destination: target });

    expect(link.host).toBe(env.SHORT_DOMAIN);
    expect(link.url).toBe(`https://${env.SHORT_DOMAIN}/${link.slug}`);
    expect(link.destination).toBe(target);

    const ctx = createExecutionContext();
    const redirect = await handleRedirect(
      new Request(link.url),
      {
        ...env,
        CLICKS: fakeClickWriter(),
        CLOCK: b.clock,
        SITE_URL: "https://site.test",
        APP_URL: "https://app.test",
      },
      ctx,
    );
    await waitOnExecutionContext(ctx);
    expect(redirect.status).toBe(302);
    expect(redirect.headers.get("Location")).toBe(target);
  });

  it("chooses a random slug of 7 lowercase letters and digits, without look-alikes", async () => {
    const b = await signedIn();

    for (let i = 0; i < 20; i++) {
      const link = await created(b, { destination: destination() });
      expect(link.slug).toMatch(/^[a-hjkmnp-z2-9]{7}$/);
    }
  });

  it("draws the random slug again when it collides", async () => {
    const taken = `t${crypto.randomUUID().slice(0, 6)}`;
    const fresh = `f${crypto.randomUUID().slice(0, 6)}`;
    const slugs = [taken, fresh];
    const b = await signedIn({ env: { RANDOM_SLUG: () => slugs.shift()! } });
    await created(b, { destination: destination(), slug: taken });

    const link = await created(b, { destination: destination() });

    expect(link.slug).toBe(fresh);
  });

  it("takes a custom slug, case-sensitive", async () => {
    const b = await signedIn();
    const slug = `Promo-${crypto.randomUUID().slice(0, 8)}`;

    const upper = await created(b, { destination: destination(), slug });
    const lower = await created(b, { destination: destination(), slug: slug.toLowerCase() });

    expect(upper.slug).toBe(slug);
    expect(lower.slug).toBe(slug.toLowerCase());
    expect(upper.url).toBe(`https://${env.SHORT_DOMAIN}/${slug}`);
  });

  it("treats an empty slug as no slug", async () => {
    const b = await signedIn();

    const link = await created(b, { destination: destination(), slug: "" });

    expect(link.slug).toMatch(/^[a-hjkmnp-z2-9]{7}$/);
  });

  it("takes a custom slug of 50 characters", async () => {
    const b = await signedIn();
    const slug = `${crypto.randomUUID()}`.replace(/-/g, "_").padEnd(50, "x");

    expect((await created(b, { destination: destination(), slug })).slug).toBe(slug);
  });

  it.each([
    ["too long", "x".repeat(51)],
    ["a dot", "menu.pdf"],
    ["a slash", "a/b"],
    ["a space", "a b"],
    ["Thai letters", "ข้าวหอม"],
  ])("refuses a slug with %s as slug_invalid", async (_, slug) => {
    const b = await signedIn();

    const response = await create(b, { destination: destination(), slug });

    expect(response.status).toBe(400);
    expect((await response.json<ErrorBody>()).error).toMatchObject({
      code: "slug_invalid",
      reason: "format",
    });
  });

  it.each(["api", "Admin", "new", "favicon.ico", "robots.txt", ".well-known"])(
    "refuses the reserved slug %s as reserved",
    async (slug) => {
      const b = await signedIn();

      const response = await create(b, { destination: destination(), slug });

      expect(response.status).toBe(400);
      expect((await response.json<ErrorBody>()).error).toMatchObject({
        code: "slug_invalid",
        reason: "reserved",
      });
    },
  );

  it("refuses a slug already taken on the Short domain, even by another Workspace", async () => {
    const slug = `menu-${crypto.randomUUID().slice(0, 8)}`;
    await created(await signedIn(), { destination: destination(), slug });
    const b = await signedIn();

    const response = await create(b, { destination: destination(), slug });

    expect(response.status).toBe(409);
    expect((await response.json<ErrorBody>()).error.code).toBe("slug_taken");
    expect(b.webRisk.lookups()).toEqual([]);
  });

  it.each([
    ["not a URL", "khaohom shop"],
    ["no scheme", "khaohom.example/menu"],
    ["ftp", "ftp://example.com/file"],
    ["javascript", "javascript:alert(1)"],
    ["data", "data:text/html,hi"],
    ["a user name", "https://bank.example@evil.example/login"],
    ["2,049 characters", `https://example.com/${"a".repeat(2049 - "https://example.com/".length)}`],
  ])("refuses a destination with %s as invalid_destination", async (_, target) => {
    const b = await signedIn();

    const response = await create(b, { destination: target });

    expect(response.status).toBe(400);
    expect((await response.json<ErrorBody>()).error.code).toBe("invalid_destination");
    expect(b.webRisk.lookups()).toEqual([]);
  });

  it("takes a destination of 2,048 characters", async () => {
    const b = await signedIn();
    const prefix = `https://example.com/${crypto.randomUUID()}/`;
    const target = prefix + "a".repeat(2048 - prefix.length);

    expect((await created(b, { destination: target })).destination).toBe(target);
  });

  it("stores the destination normalized, with the hostname in punycode", async () => {
    const b = await signedIn();
    const path = crypto.randomUUID();

    const link = await created(b, { destination: `  HTTPS://ข้าวหอม.example/${path}  ` });

    expect(link.destination).toBe(`https://xn--22c6draqk1a4n.example/${path}`);
    expect(b.webRisk.lookups()).toEqual([link.destination]);
  });

  it.each([
    ["the Short domain", () => `https://${env.SHORT_DOMAIN}/abc`],
    ["the Short domain in capitals", () => `https://${env.SHORT_DOMAIN.toUpperCase()}/abc`],
    ["the Short domain with a trailing dot", () => `http://${env.SHORT_DOMAIN}./abc`],
  ])("refuses a destination on %s, so Links can't chain", async (_, target) => {
    const b = await signedIn();

    const response = await create(b, { destination: target() });

    expect(response.status).toBe(400);
    expect((await response.json<ErrorBody>()).error.code).toBe("invalid_destination");
  });

  it("refuses a destination on any other Link host Strand serves", async () => {
    const host = uniqueHost();
    await seedLink(env.DB, { host, slug: "sale", destination: "https://example.com/" });
    const b = await signedIn();

    const response = await create(b, { destination: `https://${host}/sale` });

    expect(response.status).toBe(400);
    expect((await response.json<ErrorBody>()).error.code).toBe("invalid_destination");
  });

  it("writes an audit log entry for the new Link", async () => {
    const b = await signedIn();
    const me = await (await b.fetch("/api/me")).json<{ user: { id: string } }>();

    const link = await created(b, { destination: destination() });

    expect(await auditEntries(env.DB, `link:${link.id}`)).toEqual([
      { actor: `user:${me.user.id}`, action: "link.create", target: `link:${link.id}`, at: b.clock.now() },
    ]);
  });

  it("refuses a body without a destination", async () => {
    const b = await signedIn();

    const response = await create(b, { slug: "abc" });

    expect(response.status).toBe(400);
    expect((await response.json<ErrorBody>()).error.code).toBe("invalid_request");
  });

  it("needs a session", async () => {
    const response = await create(browser(), { destination: destination() });

    expect(response.status).toBe(401);
  });
});

describe("the safety check on create", () => {
  it("checks every new destination with Web Risk", async () => {
    const b = await signedIn();
    const target = destination();

    await created(b, { destination: target });

    expect(b.webRisk.lookups()).toEqual([target]);
  });

  it.each([
    ["malware", "malware"],
    ["social_engineering", "social_engineering"],
    ["unwanted_software", "unwanted_software"],
  ] as const)("refuses a destination Web Risk flags as %s", async (threat, reason) => {
    const target = destination();
    const b = await signedIn({ webRisk: fakeWebRisk({ threats: { [target]: [threat] } }) });

    const response = await create(b, { destination: target });

    expect(response.status).toBe(422);
    expect((await response.json<ErrorBody>()).error).toMatchObject({
      code: "destination_blocked",
      reason,
      message: expect.any(String),
    });
    expect((await (await b.fetch("/api/links")).json<{ links: unknown[] }>()).links).toEqual([]);
  });

  it.each(["blocked.example", "login.blocked.example", "BLOCKED.example", "ร้านปลอม.example"])(
    "refuses a destination on the blocklist (%s) without asking Web Risk",
    async (host) => {
      const b = await signedIn();

      const response = await create(b, { destination: `https://${host}/${crypto.randomUUID()}` });

      expect(response.status).toBe(422);
      expect((await response.json<ErrorBody>()).error).toMatchObject({
        code: "destination_blocked",
        reason: "blocklist",
      });
      expect(b.webRisk.lookups()).toEqual([]);
    },
  );

  it("doesn't treat a host that only ends like a blocked one as blocked", async () => {
    const b = await signedIn();

    await created(b, { destination: `https://notblocked.example/${crypto.randomUUID()}` });
  });

  it("fails closed when Web Risk can't answer, and creates nothing", async () => {
    const b = await signedIn({ webRisk: fakeWebRisk({ fail: true }) });

    const response = await create(b, { destination: destination() });

    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).not.toBeNull();
    expect((await response.json<ErrorBody>()).error.code).toBe("check_unavailable");
    expect((await (await b.fetch("/api/links")).json<{ links: unknown[] }>()).links).toEqual([]);
  });

  it("keeps a verdict for 7 days, then asks Web Risk again", async () => {
    const b = await signedIn();
    const target = destination();

    await created(b, { destination: target });
    b.clock.advance(7 * DAY - 1);
    await created(b, { destination: target });
    expect(b.webRisk.lookups()).toEqual([target]);

    b.clock.advance(1);
    await created(b, { destination: target });
    expect(b.webRisk.lookups()).toEqual([target, target]);
  });

  it("keeps a bad verdict too", async () => {
    const target = destination();
    const first = await signedIn({ webRisk: fakeWebRisk({ threats: { [target]: ["malware"] } }) });
    await create(first, { destination: target });
    const second = await signedIn();

    const response = await create(second, { destination: target });

    expect((await response.json<ErrorBody>()).error).toMatchObject({
      code: "destination_blocked",
      reason: "malware",
    });
    expect(second.webRisk.lookups()).toEqual([]);
  });
});

interface RateLimitedBody {
  error: { code: "rate_limited"; retryAt: number; message: string };
}

async function createMany(b: Browser, count: number) {
  for (let i = 0; i < count; i++) await created(b, { destination: destination() });
}

describe("a suspended Workspace", () => {
  /** Has one Link from before its suspension. */
  async function suspended() {
    const b = browser();
    const owner = person();
    await b.signIn(owner);
    const link = await created(b, { destination: destination() });
    const me = await (await b.fetch("/api/me")).json<{ workspace: { id: string } }>();
    await setWorkspaceStatus(env.DB, me.workspace.id, "suspended");
    return { b, owner, link };
  }

  it("can sign in again and see its status and Links", async () => {
    const { b, owner, link } = await suspended();
    b.cookies.clear();
    await b.signIn(owner);

    const me = await b.fetch("/api/me");
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({ workspace: { status: "suspended" } });
    const page = await (await b.fetch("/api/links")).json<{ links: LinkBody[] }>();
    expect(page.links).toEqual([link]);
  });

  it.each([
    ["a valid Link", {}],
    ["a slug that is also invalid", { slug: "not a slug" }],
  ])("can't create %s", async (_, extra) => {
    const { b, link } = await suspended();
    const lookups = b.webRisk.lookups().length;

    const response = await create(b, { destination: destination(), ...extra });

    expect(response.status).toBe(403);
    expect((await response.json<ErrorBody>()).error.code).toBe("workspace_suspended");
    expect(b.webRisk.lookups()).toHaveLength(lookups);
    const page = await (await b.fetch("/api/links")).json<{ links: LinkBody[] }>();
    expect(page.links).toEqual([link]);
  });
});

describe("the New Workspace rate limit", () => {
  it("refuses the 21st Link in an hour until the first one is an hour old", async () => {
    const b = await signedIn();
    const first = b.clock.now();
    await createMany(b, 1);
    b.clock.advance(10 * MINUTE);
    await createMany(b, 19);

    const refused = await create(b, { destination: destination() });

    expect(refused.status).toBe(429);
    expect(refused.headers.get("Retry-After")).toBe(String(50 * 60));
    expect((await refused.json<RateLimitedBody>()).error).toMatchObject({
      code: "rate_limited",
      retryAt: first + HOUR,
    });

    b.clock.set(first + HOUR - 1);
    expect((await create(b, { destination: destination() })).status).toBe(429);
    b.clock.set(first + HOUR);
    await created(b, { destination: destination() });
  });

  it("refuses the 101st Link in a day until the first one is a day old", async () => {
    const b = await signedIn();
    const first = b.clock.now();
    for (let hour = 0; hour < 5; hour++) {
      b.clock.set(first + hour * HOUR);
      await createMany(b, 20);
    }

    // Both windows are full: the later reopening wins.
    b.clock.set(first + 4 * HOUR + MINUTE);
    const both = await create(b, { destination: destination() });
    expect(both.status).toBe(429);
    expect((await both.json<RateLimitedBody>()).error.retryAt).toBe(first + DAY);

    b.clock.set(first + 5 * HOUR);
    const refused = await create(b, { destination: destination() });
    expect(refused.status).toBe(429);
    expect((await refused.json<RateLimitedBody>()).error.retryAt).toBe(first + DAY);

    b.clock.set(first + DAY - 1);
    expect((await create(b, { destination: destination() })).status).toBe(429);
    b.clock.set(first + DAY);
    await created(b, { destination: destination() });
  });

  it("reopens when the Workspace turns 7 days old, if that comes first", async () => {
    const b = await signedIn();
    const signUp = b.clock.now();
    b.clock.set(signUp + 7 * DAY - 30 * MINUTE);
    await createMany(b, 20);

    const refused = await create(b, { destination: destination() });
    expect((await refused.json<RateLimitedBody>()).error.retryAt).toBe(signUp + 7 * DAY);
    expect(refused.headers.get("Retry-After")).toBe(String(30 * 60));

    b.clock.set(signUp + 7 * DAY - 1);
    expect((await create(b, { destination: destination() })).status).toBe(429);
    b.clock.set(signUp + 7 * DAY);
    await createMany(b, 25);
  });

  it("counts Links that were deleted", async () => {
    const b = await signedIn();
    await createMany(b, 19);
    const link = await created(b, { destination: destination() });
    await setLinkStatus(env.DB, link.id, "deleted");

    expect((await create(b, { destination: destination() })).status).toBe(429);
  });

  it("doesn't count refused creates", async () => {
    const target = destination();
    const b = await signedIn({ webRisk: fakeWebRisk({ threats: { [target]: ["malware"] } }) });
    const slug = `menu-${crypto.randomUUID().slice(0, 8)}`;
    await created(b, { destination: destination(), slug });
    await createMany(b, 18);

    expect((await create(b, { destination: destination(), slug })).status).toBe(409);
    expect((await create(b, { destination: target })).status).toBe(422);

    await created(b, { destination: destination() });
  });

  it("counts only this Workspace's Links", async () => {
    await createMany(await signedIn(), 20);

    await created(await signedIn(), { destination: destination() });
  });

  it("explains a bad input before the limit, and skips Web Risk over the limit", async () => {
    const b = await signedIn();
    await createMany(b, 20);
    const lookups = b.webRisk.lookups().length;

    const bad = await create(b, { destination: "khaohom shop" });
    expect((await bad.json<ErrorBody>()).error.code).toBe("invalid_destination");

    expect((await create(b, { destination: destination() })).status).toBe(429);
    expect(b.webRisk.lookups()).toHaveLength(lookups);
  });

});

describe("GET /api/links", () => {
  it("lists the Workspace's Links, newest first", async () => {
    const b = await signedIn();
    const first = await created(b, { destination: destination() });
    b.clock.advance(1000);
    const second = await created(b, { destination: destination() });

    const page = await (await b.fetch("/api/links")).json<{ links: LinkBody[]; nextCursor: null }>();

    expect(page.links.map((link) => link.id)).toEqual([second.id, first.id]);
    expect(page.links[0]).toEqual(second);
    expect(page.nextCursor).toBeNull();
  });

  it("pages with a cursor, missing and repeating nothing", async () => {
    const b = await signedInPastNewWorkspace();
    const ids: string[] = [];
    for (let i = 0; i < 30; i++) {
      // Some share a creation time, so paging must not rely on it alone.
      if (i % 3 === 0) b.clock.advance(1000);
      ids.push((await created(b, { destination: destination() })).id);
    }

    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const query: string = cursor ? `?${new URLSearchParams({ cursor })}` : "";
      const page = await (await b.fetch(`/api/links${query}`)).json<{
        links: LinkBody[];
        nextCursor: string | null;
      }>();
      seen.push(...page.links.map((link) => link.id));
      cursor = page.nextCursor;
      pages += 1;
    } while (cursor);

    expect(pages).toBe(2);
    expect(seen).toHaveLength(ids.length);
    expect(new Set(seen)).toEqual(new Set(ids));
  });

  it("refuses a cursor it didn't hand out", async () => {
    const b = await signedIn();

    const response = await b.fetch("/api/links?cursor=not-a-cursor");

    expect(response.status).toBe(400);
    expect((await response.json<ErrorBody>()).error.code).toBe("invalid_request");
  });

  it("shows only the Workspace's own Links", async () => {
    await created(await signedIn(), { destination: destination() });
    const b = await signedIn();

    const page = await (await b.fetch("/api/links")).json<{ links: LinkBody[] }>();

    expect(page.links).toEqual([]);
  });

  it("returns the shape the client's sample response uses", async () => {
    const b = await signedInPastNewWorkspace();
    for (let i = 0; i < 26; i++) await created(b, { destination: destination() });

    const page = await (await b.fetch("/api/links")).json<{ links: LinkBody[] }>();

    expect(shapeOf({ ...page, links: page.links.slice(0, 1) })).toEqual(shapeOf(sampleLinkPage));
  });

  it("needs a session", async () => {
    expect((await browser().fetch("/api/links")).status).toBe(401);
  });
});
