// Drives the Hono app like a browser would: same-origin requests, and cookies
// carried from one response to the next request.
import { env } from "cloudflare:workers";
import type { GoogleProfile } from "@strand/core/workspaces";
import {
  fakeClock,
  fakeGoogleOAuth,
  fakeTurnstile,
  fakeWebRisk,
  type FakeBotCheck,
  type FakeClock,
  type FakeGoogleOAuth,
  type FakeWebRisk,
} from "@strand/core/testing";
import { expect } from "vitest";
import { app } from "../../src/worker/app.ts";
import type { AppEnv } from "../../src/worker/env.ts";

export const ORIGIN = "https://strand-app.test";

/** The /auth page's form fields. A null token leaves the field out. */
export interface SignInForm {
  token?: string | null;
  next?: string;
}

/** The page a request comes from; null sends no Origin header. */
export interface From {
  origin: string | null;
}

export interface Browser {
  clock: FakeClock;
  google: FakeGoogleOAuth;
  turnstile: FakeBotCheck;
  webRisk: FakeWebRisk;
  /** The cookies the browser holds, by name. */
  cookies: Map<string, string>;
  /**
   * A request from a page on `origin` (default: the app's own). Relative URLs
   * are on ORIGIN. Like a browser, it sends Origin on everything but GET and HEAD.
   */
  fetch(url: string, init?: RequestInit, from?: From): Promise<Response>;
  /** Submits the sign-in form, as the /auth page does. */
  startSignIn(form?: SignInForm): Promise<Response>;
  /** Starts sign-in, approves on Google as `profile`, and follows the callback. */
  signIn(profile: GoogleProfile, next?: string): Promise<Response>;
}

export function browser(
  options: { turnstile?: FakeBotCheck; webRisk?: FakeWebRisk; env?: Partial<AppEnv> } = {},
): Browser {
  const clock = fakeClock();
  const google = fakeGoogleOAuth();
  const turnstile = options.turnstile ?? fakeTurnstile("pass");
  const webRisk = options.webRisk ?? fakeWebRisk();
  const cookies = new Map<string, string>();
  const testEnv: AppEnv = {
    ...env,
    CLOCK: clock,
    GOOGLE_OAUTH: google,
    BOT_CHECK: turnstile,
    WEB_RISK: webRisk,
    ...options.env,
  };

  async function fetch(
    url: string,
    init: RequestInit = {},
    { origin }: From = { origin: ORIGIN },
  ) {
    const headers = new Headers(init.headers);
    if (cookies.size > 0) {
      headers.set("Cookie", [...cookies].map(([name, value]) => `${name}=${value}`).join("; "));
    }
    const method = init.method ?? "GET";
    if (method !== "GET" && method !== "HEAD" && origin !== null) headers.set("Origin", origin);
    const response = await app.request(new URL(url, ORIGIN).href, { ...init, headers }, testEnv);
    for (const cookie of response.headers.getSetCookie()) storeCookie(cookie);
    return response;
  }

  function storeCookie(setCookie: string) {
    const [pair = "", ...attributes] = setCookie.split(";").map((part) => part.trim());
    const name = pair.slice(0, pair.indexOf("="));
    const value = pair.slice(pair.indexOf("=") + 1);
    const expired = attributes.some((attribute) => /^max-age=0$/i.test(attribute));
    if (expired) cookies.delete(name);
    else cookies.set(name, value);
  }

  async function startSignIn({ token = "turnstile-token", next }: SignInForm = {}) {
    const form = new URLSearchParams();
    if (token !== null) form.set("cf-turnstile-response", token);
    if (next !== undefined) form.set("next", next);
    return fetch("/auth/google", { method: "POST", body: form });
  }

  async function signIn(profile: GoogleProfile, next?: string) {
    const start = await startSignIn({ next });
    expect(start.status).toBe(303);
    return fetch(google.approve(start.headers.get("Location")!, profile));
  }

  return { clock, google, turnstile, webRisk, cookies, fetch, startSignIn, signIn };
}

let people = 0;

/** A Google profile no other test uses. */
export function person(overrides: Partial<GoogleProfile> = {}): GoogleProfile {
  people += 1;
  return {
    googleId: `google-${crypto.randomUUID()}`,
    email: `person${people}@example.com`,
    name: `Person ${people}`,
    ...overrides,
  };
}

/** The attributes of the named cookie in a response's Set-Cookie headers. */
export function setCookieAttributes(response: Response, name: string): string[] | undefined {
  const cookie = response.headers.getSetCookie().find((c) => c.startsWith(`${name}=`));
  return cookie?.split(";").slice(1).map((part) => part.trim().toLowerCase());
}
