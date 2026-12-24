import type { GoogleOAuth, GoogleProfile } from "./google.ts";

const AUTHORIZE_URL = "https://accounts.google.test/auth";

export interface FakeGoogleOAuth extends GoogleOAuth {
  /**
   * Plays the person agreeing on Google's consent screen for `authorizationUrl`.
   * Returns the callback URL Google would send the browser to.
   */
  approve(authorizationUrl: string, profile: GoogleProfile): string;
  /** Plays the person cancelling on Google's consent screen. */
  deny(authorizationUrl: string): string;
}

/**
 * Behaves like Google for the code flow: each code works once, only with the
 * redirect URI it was issued for and the verifier matching its PKCE challenge.
 */
export function fakeGoogleOAuth(): FakeGoogleOAuth {
  const codes = new Map<string, { challenge: string; redirectUri: string; profile: GoogleProfile }>();

  function consent(authorizationUrl: string) {
    const params = new URL(authorizationUrl).searchParams;
    if (params.get("code_challenge_method") !== "S256") throw new Error("PKCE S256 missing (fake)");
    return {
      state: params.get("state") ?? "",
      challenge: params.get("code_challenge") ?? "",
      redirectUri: params.get("redirect_uri") ?? "",
    };
  }

  return {
    authorizationUrl({ state, codeChallenge, redirectUri }) {
      const params = new URLSearchParams({
        state,
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
        redirect_uri: redirectUri,
      });
      return `${AUTHORIZE_URL}?${params}`;
    },

    approve(authorizationUrl, profile) {
      const { state, challenge, redirectUri } = consent(authorizationUrl);
      const code = crypto.randomUUID();
      codes.set(code, { challenge, redirectUri, profile });
      return `${redirectUri}?${new URLSearchParams({ code, state })}`;
    },

    deny(authorizationUrl) {
      const { state, redirectUri } = consent(authorizationUrl);
      return `${redirectUri}?${new URLSearchParams({ error: "access_denied", state })}`;
    },

    async exchangeCode({ code, codeVerifier, redirectUri }) {
      const issued = codes.get(code);
      codes.delete(code);
      if (!issued) throw new Error("invalid_grant: unknown or used code (fake)");
      if (issued.redirectUri !== redirectUri) throw new Error("invalid_grant: redirect_uri (fake)");
      if ((await s256(codeVerifier)) !== issued.challenge) {
        throw new Error("invalid_grant: code_verifier (fake)");
      }
      return issued.profile;
    },
  };
}

// Written separately from the App Worker's own S256, so a mistake there
// fails the exchange instead of agreeing with itself.
async function s256(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
