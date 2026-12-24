import { describe, expect, it } from "vitest";
import { browser, person } from "./http.ts";
import { sampleOwner, shapeOf } from "./responses.ts";

describe("GET /api/me", () => {
  it("needs a session", async () => {
    const response = await browser().fetch("/api/me");

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: { code: "unauthorized", message: expect.any(String) },
    });
  });

  it("returns the shape the client's sample response uses", async () => {
    const b = browser();
    await b.signIn(person());

    const body = await (await b.fetch("/api/me")).json();

    expect(shapeOf(body)).toEqual(shapeOf(sampleOwner));
  });

  it("is never cached", async () => {
    const b = browser();
    await b.signIn(person());

    const response = await b.fetch("/api/me");

    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});

describe("mutating /api requests", () => {
  async function signedIn() {
    const b = browser();
    await b.signIn(person());
    return b;
  }

  it("are refused without an Origin header", async () => {
    const b = await signedIn();

    const response = await b.fetch(
      "/api/links",
      { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      { origin: null },
    );

    expect(response.status).toBe(403);
    expect((await response.json<{ error: { code: string } }>()).error.code).toBe("forbidden");
  });

  it("are refused from another origin", async () => {
    const b = await signedIn();

    const response = await b.fetch(
      "/api/links",
      { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" },
      { origin: "https://evil.example" },
    );

    expect(response.status).toBe(403);
  });

  it.each(["application/x-www-form-urlencoded", "text/plain", "multipart/form-data; boundary=x"])(
    "are refused when the body is %s",
    async (contentType) => {
      const b = await signedIn();

      const response = await b.fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": contentType },
        body: "{}",
      });

      expect(response.status).toBe(415);
      expect((await response.json<{ error: { code: string } }>()).error.code).toBe(
        "unsupported_media_type",
      );
    },
  );

  it("pass without a Content-Type when they have no body", async () => {
    const b = await signedIn();

    const response = await b.fetch("/api/links/some-id", { method: "DELETE" });

    expect(response.status).toBe(404);
  });

  it("pass when they are JSON from the app's own origin", async () => {
    const b = await signedIn();

    // An empty body passes the checks and reaches the route's own validation.
    const response = await b.fetch("/api/links", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: "{}",
    });

    expect(response.status).toBe(400);
    expect((await response.json<{ error: { code: string } }>()).error.code).toBe("invalid_request");
  });
});

describe("every Worker response", () => {
  it.each(["/api/me", "/api/unknown", "/auth/google/callback"])("is noindex: %s", async (path) => {
    const response = await browser().fetch(path);

    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
  });
});
