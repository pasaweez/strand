import { act, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "./render.tsx";
import { sampleLink } from "../worker/responses.ts";
import { server } from "./server.ts";

/** Answers `POST /api/links` with `respond`, keeping each request body. */
function answerCreate(respond: () => Response) {
  const bodies: unknown[] = [];
  server.use(
    http.post("*/api/links", async ({ request }) => {
      bodies.push(await request.json());
      return respond();
    }),
  );
  return bodies;
}

async function fillIn(app: ReturnType<typeof renderApp>, destination: string, slug = "") {
  await app.user.type(await screen.findByLabelText("Destination URL"), destination);
  if (slug) await app.user.type(screen.getByLabelText("Back-half (optional)"), slug);
  await app.user.click(screen.getByRole("button", { name: "Create link" }));
}

describe("Create Link", () => {
  it("shows the Short domain the Link will be on", async () => {
    renderApp("/new");

    await screen.findByRole("heading", { name: "Create link" });
    expect(screen.getByText("short.example")).toBeTruthy();
  });

  it("creates the Link, says it's live and copies it", async () => {
    const bodies = answerCreate(() => HttpResponse.json({ link: sampleLink }, { status: 201 }));
    const app = renderApp("/new");

    await fillIn(app, "https://khaohom.example/collections/pumpkin-custard-set", "custard");

    expect((await screen.findByRole("status")).textContent).toContain("short.example/custard is live.");
    expect(bodies).toEqual([
      { destination: "https://khaohom.example/collections/pumpkin-custard-set", slug: "custard" },
    ]);

    await app.user.click(screen.getByRole("button", { name: "Copy" }));

    expect(await navigator.clipboard.readText()).toBe("https://short.example/custard");
    expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();
  });

  it("leaves the back-half out when it's empty, for a random one", async () => {
    const bodies = answerCreate(() => HttpResponse.json({ link: sampleLink }, { status: 201 }));
    const app = renderApp("/new");

    await fillIn(app, "https://khaohom.example/menu");

    await screen.findByRole("status");
    expect(bodies).toEqual([{ destination: "https://khaohom.example/menu" }]);
  });

  it.each([
    [
      400,
      { code: "invalid_destination" },
      "Enter a full web address that starts with http:// or https://. It can't be another Strand link.",
    ],
    [400, { code: "slug_invalid", reason: "format" }, "Use 1 to 50 letters, numbers, hyphens (-) or underscores (_)."],
    [400, { code: "slug_invalid", reason: "reserved" }, "That back-half is reserved. Please choose another."],
    [403, { code: "workspace_suspended" }, "This Workspace is suspended, so it can't create links."],
    [409, { code: "slug_taken" }, "That back-half is already taken. Please choose another."],
    [
      422,
      { code: "destination_blocked", reason: "blocklist" },
      "This destination is blocked on Strand, so it can't be shortened.",
    ],
    [
      422,
      { code: "destination_blocked", reason: "malware" },
      "This page is known to spread malware, so it can't be shortened.",
    ],
    [
      422,
      { code: "destination_blocked", reason: "social_engineering" },
      "This page is known for phishing or scams, so it can't be shortened.",
    ],
    [
      422,
      { code: "destination_blocked", reason: "unwanted_software" },
      "This page is known to offer harmful software, so it can't be shortened.",
    ],
    [
      503,
      { code: "check_unavailable" },
      "We couldn't check this destination for safety just now. Please try again in a moment.",
    ],
    [400, { code: "invalid_request" }, "Something went wrong. Please try again."],
    [500, { code: "internal_error" }, "Something went wrong. Please try again."],
  ])("explains a %i %o as a readable message", async (status, error, message) => {
    answerCreate(() => HttpResponse.json({ error: { ...error, message: "(server text)" } }, { status }));
    const app = renderApp("/new");

    await fillIn(app, "https://khaohom.example/menu", "menu");

    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(screen.queryByRole("status")).toBeNull();
  });

  describe("when a New Workspace creates Links too fast", () => {
    let timeZone: string | undefined;

    beforeEach(() => {
      // A browser far from Bangkok, at 10:00 on Mon 28 Sep 2026 there.
      timeZone = process.env.TZ;
      process.env.TZ = "America/New_York";
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(Date.UTC(2026, 8, 28, 14, 0));
    });

    afterEach(() => {
      vi.useRealTimers();
      process.env.TZ = timeZone;
    });

    function answerRateLimited(retryAt: number) {
      answerCreate(() =>
        HttpResponse.json(
          { error: { code: "rate_limited", retryAt, message: "(server text)" } },
          { status: 429 },
        ),
      );
    }

    it("says when to try again, in the browser's time zone", async () => {
      answerRateLimited(Date.UTC(2026, 8, 28, 19, 5));
      const app = renderApp("/new");

      await fillIn(app, "https://khaohom.example/menu");

      expect((await screen.findByRole("alert")).textContent).toBe(
        "You've created a lot of links in a short time. Please slow down and try again at 3:05 PM.",
      );
    });

    it("adds the date when that isn't today", async () => {
      answerRateLimited(Date.UTC(2026, 8, 29, 13, 30));
      const app = renderApp("/new");

      await fillIn(app, "https://khaohom.example/menu");

      expect((await screen.findByRole("alert")).textContent).toBe(
        "You've created a lot of links in a short time. Please slow down and try again at Sep 29, 9:30 AM.",
      );
    });

    it("falls back to the generic message without a usable time", async () => {
      answerCreate(() =>
        HttpResponse.json({ error: { code: "rate_limited", message: "(server text)" } }, { status: 429 }),
      );
      const app = renderApp("/new");

      await fillIn(app, "https://khaohom.example/menu");

      expect((await screen.findByRole("alert")).textContent).toBe("Something went wrong. Please try again.");
    });
  });

  it("says so when the request can't reach Strand", async () => {
    answerCreate(() => HttpResponse.error());
    const app = renderApp("/new");

    await fillIn(app, "https://khaohom.example/menu");

    expect((await screen.findByRole("alert")).textContent).toBe("Something went wrong. Please try again.");
  });

  it("adds https:// only to the prefilled value, not to one the owner types", async () => {
    const bodies = answerCreate(() => HttpResponse.json({ link: sampleLink }, { status: 201 }));
    const app = renderApp("/new");

    await fillIn(app, "khaohom.example/menu");

    await screen.findByRole("status");
    expect(bodies).toEqual([{ destination: "khaohom.example/menu" }]);
  });

  describe("opened with a URL (/new?url=…)", () => {
    async function destinationField() {
      return (await screen.findByLabelText("Destination URL")) as HTMLInputElement;
    }

    it("fills in the destination and creates nothing until the owner confirms", async () => {
      const bodies = answerCreate(() => HttpResponse.json({ link: sampleLink }, { status: 201 }));
      const app = renderApp(`/new?url=${encodeURIComponent("https://khaohom.example/menu?lang=th")}`);

      expect((await destinationField()).value).toBe("https://khaohom.example/menu?lang=th");
      expect(bodies).toEqual([]);

      await app.user.click(screen.getByRole("button", { name: "Create link" }));

      await screen.findByRole("status");
      expect(bodies).toEqual([{ destination: "https://khaohom.example/menu?lang=th" }]);
    });

    it.each([
      ["khaohom.example/menu", "https://khaohom.example/menu"],
      ["  khaohom.example  ", "https://khaohom.example"],
      ["khaohom.example:8080/menu", "https://khaohom.example:8080/menu"],
      ["http://khaohom.example/menu", "http://khaohom.example/menu"],
      ["HTTPS://khaohom.example", "HTTPS://khaohom.example"],
    ])("fills in %j as %j", async (url, destination) => {
      renderApp(`/new?url=${encodeURIComponent(url)}`);

      expect((await destinationField()).value).toBe(destination);
    });

    it.each([
      ["another scheme", "javascript:alert(1)"],
      ["a value over the length limit", `https://khaohom.example/${"a".repeat(2100)}`],
    ])("keeps %s as it is, for the normal validation message", async (_, url) => {
      const bodies = answerCreate(() =>
        HttpResponse.json(
          { error: { code: "invalid_destination", message: "(server text)" } },
          { status: 400 },
        ),
      );
      const app = renderApp(`/new?url=${encodeURIComponent(url)}`);

      expect((await destinationField()).value).toBe(url);
      expect(screen.queryByRole("alert")).toBeNull();

      await app.user.click(screen.getByRole("button", { name: "Create link" }));

      expect((await screen.findByRole("alert")).textContent).toBe(
        "Enter a full web address that starts with http:// or https://. It can't be another Strand link.",
      );
      expect(bodies).toEqual([{ destination: url }]);
    });

    it("starts over when the URL changes", async () => {
      const app = renderApp("/new?url=khaohom.example%2Fmenu");
      await app.user.type(await screen.findByLabelText("Back-half (optional)"), "menu");

      await act(() => app.router.navigate("/new?url=khaohom.example%2Fsale"));

      expect((await destinationField()).value).toBe("https://khaohom.example/sale");
      expect((screen.getByLabelText("Back-half (optional)") as HTMLInputElement).value).toBe("");
    });
  });

  it("goes back to the Link list on Cancel", async () => {
    const app = renderApp("/new");

    await app.user.click(await screen.findByRole("link", { name: "Cancel" }));

    expect(app.location()).toBe("/");
  });
});
