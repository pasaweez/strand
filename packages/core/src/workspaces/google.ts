/** Who signed in, as Google tells it. */
export interface GoogleProfile {
  /** Google's stable account id (`sub`). */
  googleId: string;
  email: string;
  name: string;
}

export interface AuthorizationRequest {
  state: string;
  /** The PKCE S256 challenge for this sign-in's code verifier. */
  codeChallenge: string;
  redirectUri: string;
}

export interface CodeExchange {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}

/** The Google OAuth port. The real adapter talks to Google; tests use `fakeGoogleOAuth`. */
export interface GoogleOAuth {
  /** Where to send the browser to ask Google for consent. */
  authorizationUrl(request: AuthorizationRequest): string;
  /** Trades the callback's code for the signed-in profile. Throws if Google refuses. */
  exchangeCode(exchange: CodeExchange): Promise<GoogleProfile>;
}

const AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);

export function googleOAuth(
  config: { clientId: string; clientSecret: string },
  fetcher: typeof fetch = fetch,
): GoogleOAuth {
  return {
    authorizationUrl({ state, codeChallenge, redirectUri }) {
      const params = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state,
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
        prompt: "select_account",
      });
      return `${AUTHORIZE_URL}?${params}`;
    },

    async exchangeCode({ code, codeVerifier, redirectUri }) {
      const response = await fetcher(TOKEN_URL, {
        method: "POST",
        body: new URLSearchParams({
          code,
          code_verifier: codeVerifier,
          client_id: config.clientId,
          client_secret: config.clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });
      if (!response.ok) throw new Error(`Google token exchange returned ${response.status}`);
      const { id_token: idToken }: { id_token?: unknown } = await response.json();
      if (typeof idToken !== "string") throw new Error("Google sent no ID token");
      // The ID token came straight from Google's token endpoint over TLS, so its
      // signature needn't be checked (OpenID Connect Core 3.1.3.7); its claims are.
      return profileFrom(decodeJwtPayload(idToken), config.clientId);
    },
  };
}

function profileFrom(claims: Record<string, unknown>, clientId: string): GoogleProfile {
  const { iss, aud, sub, email, email_verified: emailVerified, name } = claims;
  if (typeof iss !== "string" || !ISSUERS.has(iss)) throw new Error("ID token has the wrong issuer");
  if (aud !== clientId) throw new Error("ID token is for another client");
  if (typeof sub !== "string" || !sub) throw new Error("ID token has no subject");
  if (typeof email !== "string" || emailVerified !== true) {
    throw new Error("Google account has no verified email");
  }
  return {
    googleId: sub,
    email,
    name: typeof name === "string" && name.trim() ? name.trim() : email.split("@")[0]!,
  };
}

function decodeJwtPayload(jwt: string): Record<string, unknown> {
  const payload = jwt.split(".")[1];
  if (!payload) throw new Error("ID token is malformed");
  const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  // Names can be Thai, so decode the bytes as UTF-8 rather than using atob's Latin-1.
  return JSON.parse(new TextDecoder().decode(bytes));
}
