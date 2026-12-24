import type { SignedIn } from "@strand/core/workspaces";
import type { Context } from "hono";
import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import type { CookieOptions } from "hono/utils/cookie";
import { createMiddleware } from "hono/factory";
import { apiError, type AppContext } from "./context.ts";
import { ports } from "./env.ts";

// Sent as `__Host-session`: host-only, Secure and Path=/.
const SESSION = "session";
const SESSION_SECONDS = 30 * 24 * 60 * 60;

const COOKIE: CookieOptions = {
  prefix: "host",
  path: "/",
  secure: true,
  httpOnly: true,
  sameSite: "Lax",
};

/**
 * Signs the person in on this browser for 30 days. The cookie carries the
 * user and Workspace ids and its own expiry, so checking it needs no database
 * read; the expiry is also checked here, not only by the browser.
 */
export async function startSession(c: Context<AppContext>, signedIn: SignedIn) {
  const expiresAt = ports(c.env).clock.now() + SESSION_SECONDS * 1000;
  const value = [signedIn.userId, signedIn.workspaceId, expiresAt].join(":");
  await setSignedCookie(c, SESSION, value, c.env.SESSION_SECRET, {
    ...COOKIE,
    maxAge: SESSION_SECONDS,
  });
}

export function endSession(c: Context<AppContext>) {
  deleteCookie(c, SESSION, COOKIE);
}

async function readSession(c: Context<AppContext>): Promise<SignedIn | null> {
  const value = await getSignedCookie(c, c.env.SESSION_SECRET, SESSION, "host");
  if (!value) return null;
  const [userId, workspaceId, expiresAt] = value.split(":");
  if (!userId || !workspaceId || !(Number(expiresAt) > ports(c.env).clock.now())) return null;
  return { userId, workspaceId };
}

export function unauthorized(c: Context<AppContext>) {
  return apiError(c, 401, "unauthorized", "Sign in to continue.");
}

/** Refuses requests without a valid session; sets `signedIn` for the handler. */
export const requireSession = createMiddleware<AppContext>(async (c, next) => {
  const signedIn = await readSession(c);
  if (!signedIn) return unauthorized(c);
  c.set("signedIn", signedIn);
  await next();
});

/** Short-lived cookie options for the sign-in in progress. */
export function signInCookie(maxAge: number): CookieOptions {
  return { ...COOKIE, maxAge };
}
