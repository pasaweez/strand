import { screen } from "@testing-library/react";
import { computeAccessibleName } from "dom-accessibility-api";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { renderApp } from "./render.tsx";
import { sampleLinkPage } from "../worker/responses.ts";
import { server } from "./server.ts";

/** Tabs through the page once, from the top, and returns what each stop is called. */
async function tabStops(app: ReturnType<typeof renderApp>) {
  const stops: { element: Element; name: string }[] = [];
  for (;;) {
    await app.user.tab();
    const element = document.activeElement;
    if (!element || element === document.body || stops.some((stop) => stop.element === element)) return stops;
    stops.push({ element, name: computeAccessibleName(element) });
  }
}

describe("with a keyboard", () => {
  it("the first stop skips past the navigation to the page", async () => {
    const app = renderApp("/");
    await screen.findByRole("heading", { level: 1, name: "Links" });

    await app.user.tab();
    const skip = document.activeElement!;
    expect(computeAccessibleName(skip)).toBe("Skip to content");
    await app.user.keyboard("{Enter}");

    expect(document.activeElement).toBe(screen.getByRole("main"));
  });

  it("the sidebar opens and closes, and says which it is", async () => {
    const app = renderApp("/");
    const toggle = await screen.findByRole("button", { name: "Show or hide the menu", expanded: true });

    toggle.focus();
    await app.user.keyboard("{Enter}");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    await app.user.keyboard("{Enter}");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
  });

  it("every control on Create Link can be reached, and each has a name", async () => {
    const app = renderApp("/new");
    await screen.findByLabelText("Destination URL");

    const stops = await tabStops(app);

    expect(stops.map((stop) => stop.name)).toEqual(
      expect.arrayContaining(["Destination URL", "Back-half (optional)", "Create link", "Cancel"]),
    );
    for (const stop of stops) expect(stop.name.trim(), stop.element.outerHTML).not.toBe("");
  });

  it("every control on the Link list can be reached, and each has a name", async () => {
    server.use(http.get("*/api/links", () => HttpResponse.json(sampleLinkPage)));
    const app = renderApp("/");
    await screen.findByRole("table", { name: "Your links" });

    const stops = await tabStops(app);

    expect(stops.map((stop) => stop.name)).toEqual(expect.arrayContaining(["Create link", "Copy", "Show more"]));
    for (const stop of stops) expect(stop.name.trim(), stop.element.outerHTML).not.toBe("");
  });
});
