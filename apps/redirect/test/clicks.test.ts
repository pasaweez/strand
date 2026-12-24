import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { handleRedirect } from "@strand/core/redirect";
import {
  fakeClickWriter,
  fakeClock,
  seedLink,
  TEST_START,
  uniqueHost,
  type FakeClickWriter,
  type FakeClock,
} from "@strand/core/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  ipadSafari:
    "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.71 Mobile Safari/537.36",
  androidTabletChrome:
    "Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.71 Safari/537.36",
  androidSamsung:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36",
  lineIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.9.0",
  lineAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.71 Mobile Safari/537.36 Line/14.10.1/IAB",
  facebookIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.37.108;]",
  instagramAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.71 Mobile Safari/537.36 Instagram 339.0.0.29.106 Android",
  windowsEdge:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.2592.87",
  windowsFirefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0",
  macChrome:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  macSafari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  chromebook:
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  facebookPreview: "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  twitterPreview: "Twitterbot/1.0",
  linePreview: "Mozilla/5.0 (compatible; Linespider/1.1; +https://lin.ee/4dwXkTH)",
  slackPreview: "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
  googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
} as const;

let clock: FakeClock;
let clicks: FakeClickWriter;

beforeEach(() => {
  clock = fakeClock();
  clicks = fakeClickWriter();
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function get(url: string, init?: RequestInit<IncomingRequestCfProperties>) {
  const ctx = createExecutionContext();
  const response = await handleRedirect(
    new Request(url, init),
    { ...env, CLOCK: clock, CLICKS: clicks },
    ctx,
  );
  await waitOnExecutionContext(ctx);
  return response;
}

async function seedActive(destination = "https://example.com/menu") {
  const host = uniqueHost();
  const link = await seedLink(env.DB, { host, slug: "menu", destination });
  return { host, link, url: `https://${host}/menu` };
}

describe("Click recording", () => {
  it("records one Click for an active Link through waitUntil, after responding", async () => {
    const { link, url } = await seedActive();
    clock.set(TEST_START + 1234);
    const ctx = createExecutionContext();

    const response = await handleRedirect(
      new Request(url),
      { ...env, CLOCK: clock, CLICKS: clicks },
      ctx,
    );

    expect(response.status).toBe(302);
    expect(clicks.clicks()).toHaveLength(0);

    await waitOnExecutionContext(ctx);

    expect(clicks.clicks()).toEqual([
      expect.objectContaining({
        linkId: link.id,
        workspaceId: link.workspaceId,
        at: TEST_START + 1234,
        source: "link",
      }),
    ]);
  });

  it("records a Click for every request, including ones served from the edge cache", async () => {
    const { url } = await seedActive();

    await get(url);
    await get(url);

    expect(clicks.clicks()).toHaveLength(2);
  });

  describe("Scans", () => {
    it("records ?s=qr as a Scan and removes s before redirecting", async () => {
      const { url } = await seedActive("https://example.com/menu?lang=th");

      const response = await get(`${url}?s=qr`);

      expect(response.status).toBe(302);
      expect(response.headers.get("Location")).toBe("https://example.com/menu?lang=th");
      expect(clicks.clicks()).toEqual([expect.objectContaining({ source: "qr" })]);
    });

    it("does not forward other query parameters and keeps the destination's own", async () => {
      const { url } = await seedActive("https://example.com/menu?lang=th");

      const response = await get(`${url}?s=qr&utm_source=poster&lang=en`);

      expect(response.headers.get("Location")).toBe("https://example.com/menu?lang=th");
      expect(clicks.clicks()).toEqual([expect.objectContaining({ source: "qr" })]);
    });

    it.each(["?s=link", "?s=QR", "?utm_source=qr", "?s="])(
      "records %s as a plain Click",
      async (query) => {
        const { url } = await seedActive("https://example.com/menu");

        const response = await get(`${url}${query}`);

        expect(response.headers.get("Location")).toBe("https://example.com/menu");
        expect(clicks.clicks()).toEqual([expect.objectContaining({ source: "link" })]);
      },
    );
  });

  describe("what a Click carries", () => {
    it("takes the country and city from edge metadata", async () => {
      const { url } = await seedActive();

      await get(url, { cf: { country: "TH", city: "Chiang Mai" } as IncomingRequestCfProperties });

      expect(clicks.clicks()).toEqual([
        expect.objectContaining({ country: "TH", city: "Chiang Mai" }),
      ]);
    });

    it("leaves country and city empty when edge metadata has none", async () => {
      const { url } = await seedActive();

      await get(url);

      expect(clicks.clicks()).toEqual([expect.objectContaining({ country: null, city: null })]);
    });

    it.each([
      [UA.iphoneSafari, "mobile", "ios", "safari"],
      [UA.ipadSafari, "tablet", "ios", "safari"],
      [UA.androidChrome, "mobile", "android", "chrome"],
      [UA.androidTabletChrome, "tablet", "android", "chrome"],
      [UA.androidSamsung, "mobile", "android", "samsung"],
      [UA.lineIos, "mobile", "ios", "line"],
      [UA.lineAndroid, "mobile", "android", "line"],
      [UA.facebookIos, "mobile", "ios", "facebook"],
      [UA.instagramAndroid, "mobile", "android", "instagram"],
      [UA.windowsEdge, "desktop", "windows", "edge"],
      [UA.windowsFirefox, "desktop", "windows", "firefox"],
      [UA.macChrome, "desktop", "macos", "chrome"],
      [UA.macSafari, "desktop", "macos", "safari"],
      [UA.chromebook, "desktop", "chromeos", "chrome"],
      ["", "other", "other", "other"],
    ])("reads device, OS and browser from %j", async (userAgent, device, os, browser) => {
      const { url } = await seedActive();

      await get(url, { headers: { "User-Agent": userAgent } });

      expect(clicks.clicks()).toEqual([expect.objectContaining({ device, os, browser })]);
    });

    it("keeps only the referrer's host", async () => {
      const { url } = await seedActive();

      await get(url, { headers: { Referer: "https://www.Facebook.com/some/post?id=1" } });

      expect(clicks.clicks()).toEqual([
        expect.objectContaining({ referrerHost: "www.facebook.com" }),
      ]);
    });

    it.each([undefined, "", "not a url"])(
      "leaves the referrer empty when the header is %j",
      async (referer) => {
        const { url } = await seedActive();

        await get(url, referer === undefined ? undefined : { headers: { Referer: referer } });

        expect(clicks.clicks()).toEqual([expect.objectContaining({ referrerHost: null })]);
      },
    );

    it.each([
      UA.facebookPreview,
      UA.twitterPreview,
      UA.linePreview,
      UA.slackPreview,
      UA.googlebot,
    ])("flags %j as a bot", async (userAgent) => {
      const { url } = await seedActive();

      const response = await get(url, { headers: { "User-Agent": userAgent } });

      expect(response.status).toBe(302);
      expect(clicks.clicks()).toEqual([expect.objectContaining({ bot: true })]);
    });

    it.each([UA.iphoneSafari, UA.lineIos, UA.lineAndroid, UA.facebookIos, UA.windowsEdge])(
      "does not flag %j as a bot",
      async (userAgent) => {
        const { url } = await seedActive();

        await get(url, { headers: { "User-Agent": userAgent } });

        expect(clicks.clicks()).toEqual([expect.objectContaining({ bot: false })]);
      },
    );
  });

  describe("privacy", () => {
    const IP = "203.0.113.47";
    const IP_HEADERS = {
      "CF-Connecting-IP": IP,
      "X-Forwarded-For": IP,
      "X-Real-IP": IP,
      "True-Client-IP": IP,
    };

    it("stores no IP address and sets no cookie", async () => {
      const { url } = await seedActive();

      const response = await get(url, {
        headers: { ...IP_HEADERS, "User-Agent": UA.iphoneSafari },
      });

      expect(response.headers.get("Set-Cookie")).toBeNull();
      expect(clicks.clicks()).toHaveLength(1);
      expect(clicks.rawText()).not.toContain(IP);
    });

    it("logs no IP address, even when the write fails", async () => {
      const logged: unknown[] = [];
      for (const level of ["log", "info", "warn", "error", "debug"] as const) {
        vi.spyOn(console, level).mockImplementation((...args) => void logged.push(...args));
      }
      clicks = fakeClickWriter({ fail: true });
      const { url } = await seedActive();

      await get(url, { headers: IP_HEADERS });

      expect(logged.map((entry) => String(entry)).join("\n")).not.toContain(IP);
    });
  });

  describe("failures", () => {
    it("never changes the redirect when the write fails", async () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      clicks = fakeClickWriter({ fail: true });
      const { url } = await seedActive("https://example.com/menu?lang=th");

      const response = await get(`${url}?s=qr`);

      expect(response.status).toBe(302);
      expect(response.headers.get("Location")).toBe("https://example.com/menu?lang=th");
      expect(response.headers.get("Cache-Control")).toBe("private, max-age=0");
      expect(clicks.clicks()).toHaveLength(0);
    });
  });

  describe("what records nothing", () => {
    it.each(["flagged", "suspended", "deleted"] as const)("a %s Link", async (status) => {
      const host = uniqueHost();
      await seedLink(env.DB, { host, slug: "x", destination: "https://example.com/", status });

      await get(`https://${host}/x?s=qr`);

      expect(clicks.clicks()).toHaveLength(0);
    });

    it("an unknown slug, an unknown host and a path that is not a slug", async () => {
      const { host } = await seedActive();

      await get(`https://${host}/other`);
      await get(`https://${uniqueHost()}/menu`);
      await get(`https://${host}/menu/extra`);

      expect(clicks.clicks()).toHaveLength(0);
    });
  });
});
