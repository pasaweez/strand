import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { config } from "../../src/client/config.ts";
import { renderApp } from "./render.tsx";
import { server, signedOut } from "./server.ts";
import { failingTurnstile, pendingTurnstile } from "./turnstile.ts";

describe("a visitor who isn't signed in", () => {
  it("is sent to sign-in, which remembers the page they wanted", async () => {
    server.use(signedOut);

    const app = renderApp("/profile");

    expect(await screen.findByRole("heading", { name: "Sign in to Strand" })).toBeTruthy();
    expect(app.location()).toBe("/auth?next=%2Fprofile");
  });

  it("keeps the query string of the page they wanted", async () => {
    server.use(signedOut);

    const app = renderApp("/profile?tab=account");

    await screen.findByRole("heading", { name: "Sign in to Strand" });
    expect(app.location()).toBe("/auth?next=%2Fprofile%3Ftab%3Daccount");
  });

  it("coming from the landing page's shorten box, returns to Create Link with the URL", async () => {
    server.use(signedOut);

    const app = renderApp("/new?url=khaohom.example%2Fmenu");

    await screen.findByRole("heading", { name: "Sign in to Strand" });
    expect(app.location()).toBe("/auth?next=%2Fnew%3Furl%3Dkhaohom.example%252Fmenu");
  });

  it("opening the dashboard goes to sign-in with no return target", async () => {
    server.use(signedOut);

    const app = renderApp("/");

    await screen.findByRole("heading", { name: "Sign in to Strand" });
    expect(app.location()).toBe("/auth");
  });
});

describe("the sign-in page", () => {
  it("posts the Turnstile token and the return target to the Worker", async () => {
    const app = renderApp("/auth?next=%2Fprofile");
    const button = await screen.findByRole("button", { name: "Continue with Google" });
    await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
    const form = button.closest("form")!;
    let submitted: FormData | undefined;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submitted = new FormData(form);
    });

    await app.user.click(button);

    expect(form.getAttribute("method")).toBe("post");
    expect(form.getAttribute("action")).toBe("/auth/google");
    expect(Object.fromEntries(submitted!)).toEqual({
      "cf-turnstile-response": "test-turnstile-token",
      next: "/profile",
    });
  });

  it("passes on a return target to Create Link with its URL unchanged", async () => {
    renderApp("/auth?next=%2Fnew%3Furl%3Dkhaohom.example%252Fmenu");

    const button = await screen.findByRole("button", { name: "Continue with Google" });
    const form = button.closest("form")!;

    expect(new FormData(form).get("next")).toBe("/new?url=khaohom.example%2Fmenu");
  });

  it("can't be submitted before the bot check passes", async () => {
    window.turnstile = pendingTurnstile();

    renderApp("/auth");

    const button = await screen.findByRole("button", { name: "Continue with Google" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Finish the quick check above to continue.")).toBeTruthy();
  });

  it("says so when the bot check can't load", async () => {
    window.turnstile = failingTurnstile();

    renderApp("/auth");

    expect((await screen.findByRole("alert")).textContent).toBe(
      "The quick check couldn't load. Reload the page to try again.",
    );
    expect((screen.getByRole("button", { name: "Continue with Google" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it.each([
    ["bot_check", "The quick check didn't go through. Please try again."],
    ["cancelled", "Google sign-in was cancelled."],
    ["expired", "Sign-in took too long or was interrupted. Please try again."],
    ["google", "Google sign-in didn't finish. Please try again."],
  ])("explains the %s error", async (error, message) => {
    renderApp(`/auth?error=${error}`);

    expect((await screen.findByRole("alert")).textContent).toBe(message);
  });

  it("offers Google as the only way in, with no email or password", async () => {
    renderApp("/auth");

    await screen.findByRole("heading", { name: "Sign in to Strand" });
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Continue with Google"]);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(document.querySelector("input[type=password], input[type=email]")).toBeNull();
  });

  it("links to the site's terms and privacy pages", async () => {
    renderApp("/auth");

    const terms = await screen.findByRole("link", { name: "Terms" });
    expect(terms.getAttribute("href")).toBe(`${config.siteUrl}/terms/`);
    expect(screen.getByRole("link", { name: "Privacy Policy" }).getAttribute("href")).toBe(`${config.siteUrl}/privacy/`);
  });

  it("ignores an unknown error code", async () => {
    renderApp("/auth?error=%3Cscript%3E");

    await screen.findByRole("heading", { name: "Sign in to Strand" });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
