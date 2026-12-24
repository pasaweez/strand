import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { renderApp } from "./render.tsx";
import type { LinkPage } from "../../src/client/api.ts";
import { sampleLink, sampleLinkPage, sampleOwner } from "../worker/responses.ts";
import { server } from "./server.ts";

describe("the dashboard of a new Workspace", () => {
  it("shows the first-link guide", async () => {
    renderApp("/");

    const guide = await screen.findByRole("region", { name: "Make your first link" });
    const steps = within(guide).getAllByRole("listitem").map((step) => step.textContent);
    expect(steps).toEqual([
      expect.stringContaining("Create a link"),
      expect.stringContaining("Copy it"),
      expect.stringContaining("Share it"),
    ]);
    expect(within(guide).getByRole("link", { name: "Create your first link" }).getAttribute("href")).toBe(
      "/new",
    );
  });

  it("shows the Workspace and its Plan", async () => {
    renderApp("/");

    expect(await screen.findByText("Khao Hom Shop")).toBeTruthy();
    expect(screen.getByText("Free plan")).toBeTruthy();
    // Limits of features that aren't built stay out until they are.
    expect(screen.queryByText(/tracked clicks|custom domain/i)).toBeNull();
  });

  it("names the Workspace's Plan", async () => {
    server.use(
      http.get("*/api/me", () =>
        HttpResponse.json({ ...sampleOwner, workspace: { ...sampleOwner.workspace, plan: "pro" } }),
      ),
    );

    renderApp("/");

    expect(await screen.findByText("Pro plan")).toBeTruthy();
  });

  it.each(["/", "/new", "/profile"])("says on %s that a suspended Workspace is suspended", async (path) => {
    server.use(
      http.get("*/api/me", () =>
        HttpResponse.json({
          ...sampleOwner,
          workspace: { ...sampleOwner.workspace, status: "suspended" },
        }),
      ),
    );

    renderApp(path);

    expect(await screen.findByText(/This Workspace is suspended/)).toBeTruthy();
  });

  it("shows no suspension notice for an active Workspace", async () => {
    renderApp("/");

    await screen.findByText("Khao Hom Shop");
    expect(screen.queryByText(/suspended/)).toBeNull();
  });

  it("offers a retry when the Workspace can't be loaded", async () => {
    server.use(http.get("*/api/me", () => HttpResponse.json({}, { status: 500 }), { once: true }));
    const app = renderApp("/");

    await app.user.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("region", { name: "Make your first link" })).toBeTruthy();
  });
});

describe("the Profile page", () => {
  it("shows the Google account's name and email", async () => {
    renderApp("/profile");

    await screen.findByRole("heading", { name: "Profile" });
    expect(screen.getByText("Kanya (sample)")).toBeTruthy();
    expect(screen.getByText("kanya@khaohom.example")).toBeTruthy();
  });

  it("signs out and goes to the sign-in page", async () => {
    let signOuts = 0;
    server.use(
      http.post("*/auth/sign-out", () => {
        signOuts += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const app = renderApp("/profile");

    await app.user.click(await screen.findByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("heading", { name: "Sign in to Strand" })).toBeTruthy();
    expect(app.location()).toBe("/auth");
    expect(signOuts).toBe(1);
  });

  it("says so when sign-out fails, and stays", async () => {
    server.use(http.post("*/auth/sign-out", () => HttpResponse.json({}, { status: 500 })));
    const app = renderApp("/profile");

    await app.user.click(await screen.findByRole("button", { name: "Sign out" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Couldn't sign out. Please try again.");
    expect(app.location()).toBe("/profile");
  });
});

describe("the Link list", () => {
  /** The table's rows under its header row: one per Link. */
  const linkRows = (table: HTMLElement) => within(table).getAllByRole("row").slice(1);

  const older = {
    ...sampleLink,
    id: "sample-link-older",
    slug: "k9xp2ab",
    url: "https://short.example/k9xp2ab",
    destination: "https://shopee.co.th/khaohom.example",
    createdAt: Date.UTC(2026, 8, 15, 3, 0, 0),
  };

  function answerList(pages: Record<string, LinkPage>) {
    const cursors: (string | null)[] = [];
    server.use(
      http.get("*/api/links", ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        cursors.push(cursor);
        return HttpResponse.json(pages[cursor ?? ""]);
      }),
    );
    return cursors;
  }

  it("shows each Link with its destination and date, in the order given", async () => {
    answerList({ "": { links: [sampleLink, older], nextCursor: null } });

    renderApp("/");

    const table = await screen.findByRole("table", { name: "Your links" });
    const rows = linkRows(table);
    expect(rows.map((row) => within(row).getByText(/^short\.example\//).textContent)).toEqual([
      "short.example/custard",
      "short.example/k9xp2ab",
    ]);
    expect(within(rows[0]!).getByText("https://khaohom.example/collections/pumpkin-custard-set")).toBeTruthy();
    expect(within(rows[0]!).getByText("Sep 28, 2026")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Make your first link" })).toBeNull();
  });

  it("copies a Link with one tap", async () => {
    answerList({ "": { links: [sampleLink, older], nextCursor: null } });
    const app = renderApp("/");
    const table = await screen.findByRole("table", { name: "Your links" });
    const row = linkRows(table)[1]!;

    await app.user.click(within(row).getByRole("button", { name: "Copy" }));

    expect(await navigator.clipboard.readText()).toBe("https://short.example/k9xp2ab");
    expect(within(row).getByRole("button", { name: "Copied" })).toBeTruthy();
  });

  it("shows more Links from the next page", async () => {
    const cursors = answerList({
      "": sampleLinkPage,
      "sample-cursor": { links: [older], nextCursor: null },
    });
    const app = renderApp("/");

    await app.user.click(await screen.findByRole("button", { name: "Show more" }));

    const table = screen.getByRole("table", { name: "Your links" });
    await waitFor(() => expect(linkRows(table)).toHaveLength(2));
    expect(cursors).toEqual([null, "sample-cursor"]);
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("offers a retry when the Links can't be loaded", async () => {
    server.use(http.get("*/api/links", () => HttpResponse.json({}, { status: 500 }), { once: true }));
    const app = renderApp("/");

    await app.user.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("region", { name: "Make your first link" })).toBeTruthy();
  });
});
