import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { handleRedirect, type RedirectEnv } from "@strand/core/redirect";
import {
  failingD1,
  fakeClickWriter,
  fakeClock,
  seedLink,
  setLinkDestination,
  uniqueHost,
  type FakeClickWriter,
  type FakeClock,
} from "@strand/core/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

const APP_URL = "https://app.strand.example";
const SITE_URL = "https://strand.example";
const STACK_NAMES = /cloudflare|workers?\b|\bD1\b|miniflare|drizzle|hono|wrangler|vite/i;
const PAGE_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

let clock: FakeClock;
let clicks: FakeClickWriter;

beforeEach(() => {
  clock = fakeClock();
  clicks = fakeClickWriter();
});

async function get(url: string, init?: RequestInit, overrides: Partial<RedirectEnv> = {}) {
  const ctx = createExecutionContext();
  const response = await handleRedirect(
    new Request(url, init),
    { ...env, CLOCK: clock, CLICKS: clicks, ...overrides },
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return response;
}

function hrefs(html: string) {
  return [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]!.replaceAll("&amp;", "&"));
}

async function seed(status: "active" | "flagged" | "suspended" | "deleted", slug = "x") {
  const host = uniqueHost();
  await seedLink(env.DB, {
    host,
    slug,
    destination: `https://destination.example/${status}`,
    status,
  });
  return { host, url: `https://${host}/${slug}` };
}

describe("warning page", () => {
  it.each([
    ["flagged", 403, "This link may be unsafe"],
    ["suspended", 451, "This link has been suspended"],
  ] as const)("a %s Link gets the warning page with %i", async (status, code, heading) => {
    const { url } = await seed(status);

    const response = await get(url);
    const html = await response.text();

    expect(response.status).toBe(code);
    expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("Location")).toBeNull();
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(html).toContain(heading);
    expect(html).not.toContain("destination.example");
    for (const href of hrefs(html)) {
      expect(href.startsWith(`${APP_URL}/`) || href.startsWith(`${SITE_URL}/`)).toBe(true);
    }
    expect(clicks.clicks()).toHaveLength(0);
  });
});

describe("branded 404", () => {
  it.each([
    ["an unknown host", async () => `https://${uniqueHost()}/menu`],
    ["an unknown slug", async () => `https://${(await seed("active")).host}/other`],
    ["a deleted Link", async () => (await seed("deleted")).url],
    ["a path that is not a slug", async () => `${(await seed("active")).url}/extra`],
    ["a Custom domain's root", async () => `https://${(await seed("active")).host}/`],
  ])("%s gets the branded 404", async (_, target) => {
    const response = await get(await target());
    const html = await response.text();

    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(html).toContain("Link not found");
    expect(html).not.toContain("destination.example");
  });
});

describe("when D1 or the cache fails", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    return () => vi.restoreAllMocks();
  });

  it("serves a stale cached Link and still records the Click", async () => {
    const host = uniqueHost();
    await seedLink(env.DB, { host, slug: "menu", destination: "https://example.com/menu" });
    await get(`https://${host}/menu`);
    clock.advance(60_000);

    const response = await get(`https://${host}/menu`, undefined, { DB: failingD1() });

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("https://example.com/menu");
    expect(clicks.clicks()).toHaveLength(2);
  });

  it("serves a stale cached miss as the branded 404", async () => {
    const host = uniqueHost();
    await get(`https://${host}/menu`);
    clock.advance(60_000);

    const response = await get(`https://${host}/menu`, undefined, { DB: failingD1() });

    expect(response.status).toBe(404);
    expect(await response.text()).toContain("Link not found");
  });

  it("serves a stale cached flagged Link as the warning page", async () => {
    const { url } = await seed("flagged");
    await get(url);
    clock.advance(60_000);

    const response = await get(url, undefined, { DB: failingD1() });

    expect(response.status).toBe(403);
  });

  it("serves the unavailable page with 503 when nothing is cached", async () => {
    const response = await get(`https://${uniqueHost()}/menu`, undefined, { DB: failingD1() });
    const html = await response.text();

    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("60");
    expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(html).toContain("This link is temporarily unavailable");
    expect(clicks.clicks()).toHaveLength(0);
  });

  it("treats a Cache API failure as a miss", async () => {
    const { url } = await seed("active");
    // The Cache API is otherwise real; this only injects a failed read.
    vi.spyOn(caches.default, "match").mockRejectedValue(new Error("cache down"));

    const response = await get(url);

    expect(response.status).toBe(302);
  });

  it("goes back to D1 as soon as it recovers", async () => {
    const host = uniqueHost();
    const link = await seedLink(env.DB, {
      host,
      slug: "menu",
      destination: "https://example.com/old",
    });
    await get(`https://${host}/menu`);
    clock.advance(60_000);
    await setLinkDestination(env.DB, link.id, "https://example.com/new");

    const during = await get(`https://${host}/menu`, undefined, { DB: failingD1() });
    const after = await get(`https://${host}/menu`);

    expect(during.headers.get("Location")).toBe("https://example.com/old");
    expect(after.headers.get("Location")).toBe("https://example.com/new");
  });
});

describe("language", () => {
  it.each([null, "th", "th-TH,th;q=0.9,en;q=0.8", "fr"])(
    "pages are in English whatever the visitor asks for (Accept-Language %j)",
    async (header) => {
      const headers: HeadersInit = header === null ? {} : { "Accept-Language": header };

      const response = await get(`https://${uniqueHost()}/menu`, { headers });
      const html = await response.text();

      expect(response.headers.get("Content-Language")).toBe("en");
      expect(response.headers.get("Vary")).toBeNull();
      expect(html).toContain('<html lang="en">');
      expect(html).toContain("Link not found");
      expect(hrefs(html)).toContain(`${SITE_URL}/`);
    },
  );
});

describe("every page", () => {
  const pages = [
    ["flagged", async () => (await seed("flagged", "promo")).host, {}],
    ["suspended", async () => (await seed("suspended", "promo")).host, {}],
    ["not found", async () => uniqueHost(), {}],
    ["unavailable", async () => uniqueHost(), { DB: failingD1() }],
  ] as const;

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    return () => vi.restoreAllMocks();
  });

  it.each(pages)(
    "the %s page links to the report page for the requested Link",
    async (_, seedHost, overrides) => {
      const host = await seedHost();

      const response = await get(`https://${host}/promo?s=qr&utm_source=x`, undefined, overrides);
      const html = await response.text();

      const reported = encodeURIComponent(`https://${host}/promo`);
      expect(hrefs(html)).toContain(`${APP_URL}/report?url=${reported}`);
      expect(html).toContain("Report abuse");
      expect(html).not.toContain("s=qr");
      // Only the encoded report link carries the address; the page text never does.
      expect(html).not.toContain(`${host}/promo`);
    },
  );

  it.each(pages)(
    "the %s page is self-contained and never names the tech stack",
    async (_, seedHost, overrides) => {
      const response = await get(`https://${await seedHost()}/promo`, undefined, overrides);
      const html = await response.text();

      expect(html).not.toMatch(STACK_NAMES);
      expect(html).not.toMatch(/<script|<link|<iframe|<img|\bsrc=|@import|url\(/i);
      expect(response.headers.get("Content-Security-Policy")).toBe(PAGE_CSP);
      expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
      expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
      expect(response.headers.get("Set-Cookie")).toBeNull();
    },
  );
});

describe("the Short domain's root", () => {
  it.each([undefined, "th-TH,th;q=0.9"])("redirects to the site's home (Accept-Language %j)", async (acceptLanguage) => {
    const shortDomain = uniqueHost();
    const headers: HeadersInit = acceptLanguage ? { "Accept-Language": acceptLanguage } : {};

    const response = await get(
      `https://${shortDomain.toUpperCase()}/`,
      { headers },
      { SHORT_DOMAIN: shortDomain },
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe(`${SITE_URL}/`);
    expect(response.headers.get("Cache-Control")).toBe("private, max-age=0");
    expect(response.headers.get("Vary")).toBeNull();
    expect(clicks.clicks()).toHaveLength(0);
  });

  it("serves Links on the Short domain as usual", async () => {
    const { host, url } = await seed("active");

    const response = await get(url, undefined, { SHORT_DOMAIN: host });

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("https://destination.example/active");
  });

  it("does not redirect other paths that aren't a slug", async () => {
    const shortDomain = uniqueHost();

    const response = await get(`https://${shortDomain}/a/b`, undefined, {
      SHORT_DOMAIN: shortDomain,
    });

    expect(response.status).toBe(404);
  });
});
