import { failingD1, fakeTurnstile } from "@strand/core/testing";
import { describe, expect, it } from "vitest";
import { browser, ORIGIN, person, setCookieAttributes } from "./http.ts";

const SESSION = "__Host-session";
const DAY = 24 * 60 * 60 * 1000;

async function me(b: ReturnType<typeof browser>) {
  return b.fetch("/api/me");
}

describe("starting sign-in", () => {
  it("checks the Turnstile token, then sends the browser to Google with state and PKCE", async () => {
    const b = browser();

    const response = await b.startSignIn({ token: "widget-token" });

    expect(response.status).toBe(303);
    const google = new URL(response.headers.get("Location")!);
    expect(google.origin).toBe("https://accounts.google.test");
    expect(google.searchParams.get("state")).toMatch(/^[\w-]{32,}$/);
    expect(google.searchParams.get("code_challenge")).toMatch(/^[\w-]{43}$/);
    expect(google.searchParams.get("redirect_uri")).toBe(`${ORIGIN}/auth/google/callback`);
    expect(b.turnstile.tokens()).toEqual(["widget-token"]);
  });

  it("uses a new state and challenge for every sign-in", async () => {
    const b = browser();

    const first = new URL((await b.startSignIn()).headers.get("Location")!).searchParams;
    const second = new URL((await b.startSignIn()).headers.get("Location")!).searchParams;

    expect(second.get("state")).not.toBe(first.get("state"));
    expect(second.get("code_challenge")).not.toBe(first.get("code_challenge"));
  });

  it("is refused without a Turnstile token, and Turnstile isn't asked", async () => {
    const b = browser();

    const response = await b.startSignIn({ token: null, next: "/profile" });

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/auth?error=bot_check&next=%2Fprofile");
    expect(b.turnstile.tokens()).toEqual([]);
  });

  it("is refused when Turnstile rejects the token", async () => {
    const b = browser({ turnstile: fakeTurnstile("fail") });

    const response = await b.startSignIn();

    expect(response.headers.get("Location")).toBe("/auth?error=bot_check");
  });

  it("is refused when Turnstile can't be reached", async () => {
    const b = browser({ turnstile: fakeTurnstile("error") });

    const response = await b.startSignIn();

    expect(response.headers.get("Location")).toBe("/auth?error=bot_check");
  });

  it("is refused from another origin", async () => {
    const b = browser();

    const response = await b.fetch(
      "/auth/google",
      { method: "POST", body: new URLSearchParams({ "cf-turnstile-response": "t" }) },
      { origin: "https://evil.example" },
    );

    expect(response.status).toBe(403);
    expect(b.turnstile.tokens()).toEqual([]);
  });
});

describe("the Google callback", () => {
  it("signs in and returns to the dashboard", async () => {
    const b = browser();

    const response = await b.signIn(person());

    expect(response.status).toBe(303);
    expect(response.headers.get("Location")).toBe("/");
    expect(b.cookies.has(SESSION)).toBe(true);
  });

  it("creates a Free Workspace named after the person on the first sign-in", async () => {
    const b = browser();
    const kanya = person({ name: "กัญญา ข้าวหอม", email: "kanya@example.com" });

    await b.signIn(kanya);
    const response = await me(b);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      user: { id: expect.any(String), name: "กัญญา ข้าวหอม", email: "kanya@example.com" },
      workspace: { id: expect.any(String), name: "กัญญา ข้าวหอม", plan: "free", status: "active" },
      limits: { customDomains: 1, trackedClicksPerMonth: 5000, seats: 1, historyDays: 30 },
      shortDomain: "short-domain.invalid",
    });
  });

  it("creates nothing new on later sign-ins, and keeps the profile up to date", async () => {
    const kanya = person();
    const firstBrowser = browser();
    await firstBrowser.signIn(kanya);
    const first = await (await me(firstBrowser)).json<{ user: { id: string }; workspace: { id: string } }>();

    const laterBrowser = browser();
    await laterBrowser.signIn({ ...kanya, name: "Kanya K.", email: "new@example.com" });
    const later = await (await me(laterBrowser)).json<{
      user: { id: string; name: string; email: string };
      workspace: { id: string; name: string };
    }>();

    expect(later.user.id).toBe(first.user.id);
    expect(later.workspace.id).toBe(first.workspace.id);
    expect(later.user).toMatchObject({ name: "Kanya K.", email: "new@example.com" });
    // The Workspace keeps the name it was given.
    expect(later.workspace.name).toBe(kanya.name);
  });

  it("gives different people different Workspaces", async () => {
    const a = browser();
    const b = browser();
    await a.signIn(person());
    await b.signIn(person());

    const aWorkspace = (await (await me(a)).json<{ workspace: { id: string } }>()).workspace;
    const bWorkspace = (await (await me(b)).json<{ workspace: { id: string } }>()).workspace;

    expect(aWorkspace.id).not.toBe(bWorkspace.id);
  });

  it("refuses a callback whose state doesn't match the one sent to Google", async () => {
    const b = browser();
    const start = await b.startSignIn();
    const callback = new URL(b.google.approve(start.headers.get("Location")!, person()));
    callback.searchParams.set("state", "forged-state");

    const response = await b.fetch(callback.href);

    expect(response.headers.get("Location")).toBe("/auth?error=expired");
    expect(b.cookies.has(SESSION)).toBe(false);
  });

  it("refuses a callback from a browser that didn't start the sign-in", async () => {
    const starter = browser();
    const start = await starter.startSignIn();
    const callback = starter.google.approve(start.headers.get("Location")!, person());

    const other = browser();
    const response = await other.fetch(callback);

    expect(response.headers.get("Location")).toBe("/auth?error=expired");
    expect(other.cookies.has(SESSION)).toBe(false);
  });

  it("refuses a sign-in that was started more than 10 minutes ago", async () => {
    const b = browser();
    const start = await b.startSignIn();
    const callback = b.google.approve(start.headers.get("Location")!, person());
    b.clock.advance(11 * 60 * 1000);

    const response = await b.fetch(callback);

    expect(response.headers.get("Location")).toBe("/auth?error=expired");
    expect(b.cookies.has(SESSION)).toBe(false);
  });

  it("can't be replayed", async () => {
    const b = browser();
    const start = await b.startSignIn();
    const callback = b.google.approve(start.headers.get("Location")!, person());
    await b.fetch(callback);
    await b.fetch("/auth/sign-out", { method: "POST" });

    const replay = await b.fetch(callback);

    expect(replay.headers.get("Location")).toBe("/auth?error=expired");
    expect(b.cookies.has(SESSION)).toBe(false);
  });

  it("goes back to the sign-in page when the person cancels on Google", async () => {
    const b = browser();
    const start = await b.startSignIn({ next: "/profile" });

    const response = await b.fetch(b.google.deny(start.headers.get("Location")!));

    expect(response.headers.get("Location")).toBe("/auth?error=cancelled&next=%2Fprofile");
    expect(b.cookies.has(SESSION)).toBe(false);
  });

  it("goes back to the sign-in page when Google refuses the code", async () => {
    const b = browser();
    const start = await b.startSignIn();
    const callback = new URL(b.google.approve(start.headers.get("Location")!, person()));
    callback.searchParams.set("code", "not-a-real-code");

    const response = await b.fetch(callback.href);

    expect(response.headers.get("Location")).toBe("/auth?error=google");
    expect(b.cookies.has(SESSION)).toBe(false);
  });
});

describe("the session", () => {
  it("is a 30-day HttpOnly, Secure, SameSite=Lax cookie", async () => {
    const b = browser();

    const response = await b.signIn(person());

    const attributes = setCookieAttributes(response, SESSION);
    expect(attributes).toEqual(
      expect.arrayContaining(["httponly", "secure", "samesite=lax", "path=/", `max-age=${30 * 24 * 60 * 60}`]),
    );
  });

  it("is not set before Google returns", async () => {
    const b = browser();

    await b.startSignIn();

    expect(b.cookies.has(SESSION)).toBe(false);
    expect((await me(b)).status).toBe(401);
  });

  it("still works after 29 days and stops after 30", async () => {
    const b = browser();
    await b.signIn(person());

    b.clock.advance(29 * DAY);
    expect((await me(b)).status).toBe(200);

    b.clock.advance(1 * DAY + 1);
    expect((await me(b)).status).toBe(401);
  });

  it("is checked without reading the database", async () => {
    const b = browser();
    await b.signIn(person());
    const databaseDown = browser({ env: { DB: failingD1() } });
    for (const [name, value] of b.cookies) databaseDown.cookies.set(name, value);

    // Only the handler reads D1, so the session passes and the read fails.
    const response = await me(databaseDown);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: { code: "internal_error", message: expect.any(String) },
    });
  });

  it("is refused when tampered with", async () => {
    const b = browser();
    await b.signIn(person());
    const other = browser();
    await other.signIn(person());
    // Swap in the other person's ids but keep this cookie's signature.
    const [, signature] = b.cookies.get(SESSION)!.split(".");
    const [otherValue] = other.cookies.get(SESSION)!.split(".");
    b.cookies.set(SESSION, `${otherValue}.${signature}`);

    const response = await me(b);

    expect(response.status).toBe(401);
  });

  it("ends on sign-out", async () => {
    const b = browser();
    await b.signIn(person());

    const response = await b.fetch("/auth/sign-out", { method: "POST" });

    expect(response.status).toBe(204);
    expect(setCookieAttributes(response, SESSION)).toContain("max-age=0");
    expect((await me(b)).status).toBe(401);
  });

  it("isn't ended by a sign-out from another origin", async () => {
    const b = browser();
    await b.signIn(person());

    const response = await b.fetch(
      "/auth/sign-out",
      { method: "POST" },
      { origin: "https://evil.example" },
    );

    expect(response.status).toBe(403);
    expect((await me(b)).status).toBe(200);
  });
});

describe("the return target (next)", () => {
  it.each([
    ["/profile", "/profile"],
    ["/new?url=https%3A%2F%2Fexample.com%2Fmenu", "/new?url=https%3A%2F%2Fexample.com%2Fmenu"],
    ["/new?url=https://example.com/menu", "/new?url=https://example.com/menu"],
    // The query string is passed on as it is, even when it wouldn't decode.
    ["/new?url=https%3A%2F%2Fexample.com%2F%E0%B8", "/new?url=https%3A%2F%2Fexample.com%2F%E0%B8"],
    ["/new?url=https%3A%2F%2Fexample.com%2Fa%5Cb", "/new?url=https%3A%2F%2Fexample.com%2Fa%5Cb"],
  ])("returns to the same-origin path %s", async (next, location) => {
    const b = browser();

    const response = await b.signIn(person(), next);

    expect(response.headers.get("Location")).toBe(location);
  });

  it.each([
    "https://evil.example/",
    "http:/evil.example",
    "javascript:alert(1)",
    "//evil.example",
    "//evil.example/new?url=https://khaohom.example",
    "https://evil.example/new?url=https://khaohom.example",
    "/\\evil.example",
    "\\\\evil.example",
    "/%2Fevil.example",
    "%2F%2Fevil.example",
    "/%5Cevil.example",
    "/.//evil.example",
    "/%09/evil.example",
    "/\t/evil.example",
    "profile",
    "",
    "/%E0%A4%A",
    "?next=//evil.example",
    "#//evil.example",
  ])("falls back to the dashboard for %j", async (next) => {
    const b = browser();

    const response = await b.signIn(person(), next);

    expect(response.headers.get("Location")).toBe("/");
  });
});
