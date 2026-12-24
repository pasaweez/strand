import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import indexHtml from "../../index.html?raw";
import { config } from "../../src/client/config.ts";
import { renderApp } from "./render.tsx";

// Strand is English only for now (ADR 0007): no language choice anywhere, and
// a browser or an old cookie asking for Thai still gets English.

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the dashboard is in English", () => {
  it("says so in the page it serves, before any script runs", () => {
    expect(indexHtml).toMatch(/<html lang="en">/);
  });

  it("even when the browser prefers Thai and an old cookie asks for it", async () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["th-TH", "th"]);
    document.cookie = "lang=th; Path=/";

    renderApp("/");

    expect(await screen.findByRole("heading", { name: "Links" })).toBeTruthy();
    expect(document.documentElement.lang).toBe("en");
  });

  it.each(["/auth", "/profile"])("offers no language switch on %s", async (path) => {
    renderApp(path);

    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByRole("group", { name: "Language" })).toBeNull();
  });

  it("links the sign-in page to the site's terms and privacy pages", async () => {
    renderApp("/auth");

    expect((await screen.findByRole("link", { name: /terms/i })).getAttribute("href")).toBe(
      `${config.siteUrl}/terms/`,
    );
    expect(screen.getByRole("link", { name: /privacy/i }).getAttribute("href")).toBe(`${config.siteUrl}/privacy/`);
  });
});
