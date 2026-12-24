import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MESSAGES } from "../../src/client/i18n.tsx";
import { renderApp } from "./render.tsx";

// Each page has one level-1 heading, and it holds exactly the page's name.

const PAGES = [
  { page: "the sign-in page", path: "/auth", title: MESSAGES.en.auth.title },
  { page: "the Link list", path: "/", title: MESSAGES.en.links.title },
  { page: "Create Link", path: "/new", title: MESSAGES.en.createLink.title },
  { page: "Profile", path: "/profile", title: MESSAGES.en.profile.title },
  { page: "the not-found page", path: "/nope", title: MESSAGES.en.notFound.title },
];

describe("page titles", () => {
  it.each(PAGES)("$page has one level-1 heading with its exact name", async ({ path, title }) => {
    renderApp(path);

    const heading = await screen.findByRole("heading", { level: 1, name: title });

    expect(heading.textContent).toBe(title);
    expect(screen.getAllByRole("heading", { level: 1 })).toEqual([heading]);
  });
});
