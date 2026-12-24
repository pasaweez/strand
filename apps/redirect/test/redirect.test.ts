import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { handleRedirect } from "@strand/core/redirect";
import {
  fakeClock,
  seedLink,
  setLinkDestination,
  uniqueHost,
  type FakeClock,
} from "@strand/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

let clock: FakeClock;

beforeEach(() => {
  clock = fakeClock();
});

async function get(url: string) {
  const ctx = createExecutionContext();
  const response = await handleRedirect(new Request(url), { ...env, CLOCK: clock }, ctx);
  await waitOnExecutionContext(ctx);
  return response;
}

describe("handleRedirect", () => {
  it("redirects an active Link to its destination", async () => {
    const host = uniqueHost();
    await seedLink(env.DB, { host, slug: "menu", destination: "https://example.com/menu?lang=th" });

    const response = await get(`https://${host}/menu`);

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("https://example.com/menu?lang=th");
    expect(response.headers.get("Cache-Control")).toBe("private, max-age=0");
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });

  it("serves any host that has Links, not only the Short domain", async () => {
    const host = `go-${crypto.randomUUID()}.yourshop.co`; // sample Custom domain
    await seedLink(env.DB, { host, slug: "sale", destination: "https://yourshop.co/sale" });

    const response = await get(`https://${host}/sale`);

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("https://yourshop.co/sale");
  });

  it("matches the request hostname case-insensitively", async () => {
    const host = uniqueHost();
    await seedLink(env.DB, { host, slug: "a1", destination: "https://example.com/" });

    const response = await get(`https://${host.toUpperCase()}/a1`);

    expect(response.status).toBe(302);
  });

  it("treats the slug as case-sensitive", async () => {
    const host = uniqueHost();
    await seedLink(env.DB, { host, slug: "Promo", destination: "https://example.com/" });

    expect((await get(`https://${host}/Promo`)).status).toBe(302);
    expect((await get(`https://${host}/promo`)).status).toBe(404);
  });

  it("returns 404 for an unknown host", async () => {
    const response = await get(`https://${uniqueHost()}/menu`);

    expect(response.status).toBe(404);
  });

  it("returns 404 for an unknown slug on a known host", async () => {
    const host = uniqueHost();
    await seedLink(env.DB, { host, slug: "menu", destination: "https://example.com/" });

    const response = await get(`https://${host}/other`);

    expect(response.status).toBe(404);
  });

  it("returns 404 for a deleted Link", async () => {
    const host = uniqueHost();
    await seedLink(env.DB, {
      host,
      slug: "gone",
      destination: "https://example.com/",
      status: "deleted",
    });

    const response = await get(`https://${host}/gone`);

    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("example.com");
  });

  it.each(["/", "/menu/", "/menu/extra", "//menu"])(
    "returns 404 when the path %s is not exactly one segment",
    async (path) => {
      const host = uniqueHost();
      await seedLink(env.DB, { host, slug: "menu", destination: "https://example.com/" });

      const response = await get(`https://${host}${path}`);

      expect(response.status).toBe(404);
    },
  );

  describe("edge cache", () => {
    it("keeps serving the cached destination until 60 seconds have passed", async () => {
      const host = uniqueHost();
      const link = await seedLink(env.DB, {
        host,
        slug: "menu",
        destination: "https://example.com/old",
      });
      expect((await get(`https://${host}/menu`)).headers.get("Location")).toBe(
        "https://example.com/old",
      );

      await setLinkDestination(env.DB, link.id, "https://example.com/new");

      clock.advance(59_999);
      expect((await get(`https://${host}/menu`)).headers.get("Location")).toBe(
        "https://example.com/old",
      );

      clock.advance(1);
      expect((await get(`https://${host}/menu`)).headers.get("Location")).toBe(
        "https://example.com/new",
      );
    });

    it("caches a miss for 60 seconds too", async () => {
      const host = uniqueHost();
      expect((await get(`https://${host}/late`)).status).toBe(404);

      await seedLink(env.DB, { host, slug: "late", destination: "https://example.com/late" });

      clock.advance(30_000);
      expect((await get(`https://${host}/late`)).status).toBe(404);

      clock.advance(30_000);
      const response = await get(`https://${host}/late`);
      expect(response.status).toBe(302);
      expect(response.headers.get("Location")).toBe("https://example.com/late");
    });

    it("starts a new 60-second window after refreshing from D1", async () => {
      const host = uniqueHost();
      const link = await seedLink(env.DB, { host, slug: "m", destination: "https://example.com/1" });
      await get(`https://${host}/m`);

      clock.advance(60_000);
      await setLinkDestination(env.DB, link.id, "https://example.com/2");
      expect((await get(`https://${host}/m`)).headers.get("Location")).toBe(
        "https://example.com/2",
      );

      await setLinkDestination(env.DB, link.id, "https://example.com/3");
      clock.advance(59_999);
      expect((await get(`https://${host}/m`)).headers.get("Location")).toBe(
        "https://example.com/2",
      );
    });
  });
});
