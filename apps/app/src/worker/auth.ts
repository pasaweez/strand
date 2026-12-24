import { signIn } from "@strand/core/workspaces";
import { Hono, type Context } from "hono";
import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import type { AppContext } from "./context.ts";
import { ports } from "./env.ts";
import { safeReturnPath } from "./return-path.ts";
import { endSession, signInCookie, startSession } from "./session.ts";

// Google sign-in: POST /auth/google (from the /auth page's form) checks
// Turnstile and sends the browser to Google; Google sends it back to
// GET /auth/google/callback. The state, PKCE verifier and return path wait
// in between in a signed, short-lived `__Host-oauth` cookie.

const OAUTH = "oauth";
const OAUTH_SECONDS = 10 * 60;

interface PendingSignIn {
  state: string;
  verifier: string;
  next: string;
  expiresAt: number;
}

/** Why the /auth page is shown again; the client turns it into a message. */
export type SignInError = "bot_check" | "cancelled" | "expired" | "google";

export const auth = new Hono<AppContext>()
  .post("/google", async (c) => {
    const form = await c.req.parseBody();
    const next = safeReturnPath(typeof form.next === "string" ? form.next : null);
    const token = form["cf-turnstile-response"];
    if (typeof token !== "string" || !token || !(await passesBotCheck(c, token))) {
      return c.redirect(authPage("bot_check", next), 303);
    }

    const { clock, google } = ports(c.env);
    const pending: PendingSignIn = {
      state: randomToken(),
      verifier: randomToken(),
      next,
      expiresAt: clock.now() + OAUTH_SECONDS * 1000,
    };
    await setSignedCookie(
      c,
      OAUTH,
      JSON.stringify(pending),
      c.env.SESSION_SECRET,
      signInCookie(OAUTH_SECONDS),
    );
    const authorizationUrl = google.authorizationUrl({
      state: pending.state,
      codeChallenge: await s256(pending.verifier),
      redirectUri: callbackUrl(c),
    });
    return c.redirect(authorizationUrl, 303);
  })

  .get("/google/callback", async (c) => {
    const pending = await takePendingSignIn(c);
    if (!pending || c.req.query("state") !== pending.state) {
      return c.redirect(authPage("expired", pending?.next), 303);
    }
    if (c.req.query("error")) return c.redirect(authPage("cancelled", pending.next), 303);
    const code = c.req.query("code");
    if (!code) return c.redirect(authPage("expired", pending.next), 303);

    const { clock, google } = ports(c.env);
    let profile;
    try {
      profile = await google.exchangeCode({
        code,
        codeVerifier: pending.verifier,
        redirectUri: callbackUrl(c),
      });
    } catch (error) {
      console.error("Google sign-in failed:", messageOf(error));
      return c.redirect(authPage("google", pending.next), 303);
    }

    await startSession(c, await signIn(c.env.DB, clock, profile));
    return c.redirect(safeReturnPath(pending.next), 303);
  })

  .post("/sign-out", (c) => {
    endSession(c);
    return c.body(null, 204);
  });

async function passesBotCheck(c: Context<AppContext>, token: string): Promise<boolean> {
  try {
    return await ports(c.env).botCheck.verify(token);
  } catch (error) {
    console.error("Bot check failed:", messageOf(error));
    return false;
  }
}

/** Reads and clears the sign-in cookie, so each sign-in completes at most once. */
async function takePendingSignIn(c: Context<AppContext>): Promise<PendingSignIn | null> {
  const value = await getSignedCookie(c, c.env.SESSION_SECRET, OAUTH, "host");
  deleteCookie(c, OAUTH, signInCookie(0));
  if (!value) return null;
  const pending: PendingSignIn = JSON.parse(value);
  return pending.expiresAt > ports(c.env).clock.now() ? pending : null;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "unknown error";
}

function authPage(error: SignInError, next = "/"): string {
  const params = new URLSearchParams({ error });
  if (next !== "/") params.set("next", next);
  return `/auth?${params}`;
}

function callbackUrl(c: Context): string {
  return `${new URL(c.req.url).origin}/auth/google/callback`;
}

function randomToken(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

async function s256(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
