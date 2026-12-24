// The real outside-service adapters, with `fetch` stubbed at their edge. Every
// other test uses the fakes, so these pin what the adapters send and accept.
import { turnstile, webRisk } from "@strand/core/safety";
import { googleOAuth } from "@strand/core/workspaces";
import { describe, expect, it } from "vitest";

interface Call {
  url: string;
  body: URLSearchParams;
}

function stubFetch(respond: () => Response) {
  const calls: Call[] = [];
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), body: new URLSearchParams(init?.body as URLSearchParams) });
    return respond();
  }) as typeof fetch;
  return { calls, fetcher };
}

describe("turnstile", () => {
  it("sends the secret and token to siteverify, without the visitor's IP", async () => {
    const { calls, fetcher } = stubFetch(() => Response.json({ success: true }));

    const passed = await turnstile("secret-key", fetcher).verify("widget-token");

    expect(passed).toBe(true);
    expect(calls[0]!.url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(Object.fromEntries(calls[0]!.body)).toEqual({ secret: "secret-key", response: "widget-token" });
  });

  it("fails a token siteverify rejects", async () => {
    const { fetcher } = stubFetch(() =>
      Response.json({ success: false, "error-codes": ["invalid-input-response"] }),
    );

    expect(await turnstile("secret-key", fetcher).verify("bad")).toBe(false);
  });

  it("throws when siteverify can't answer", async () => {
    const { fetcher } = stubFetch(() => new Response("down", { status: 503 }));

    await expect(turnstile("secret-key", fetcher).verify("t")).rejects.toThrow();
  });
});

describe("googleOAuth", () => {
  const config = { clientId: "client-id.apps.googleusercontent.com", clientSecret: "client-secret" };

  function idToken(claims: Record<string, unknown>) {
    const encode = (value: unknown) =>
      btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
    return `${encode({ alg: "RS256" })}.${encode(claims)}.signature`;
  }

  const validClaims = {
    iss: "https://accounts.google.com",
    aud: config.clientId,
    sub: "1234567890",
    email: "kanya@example.com",
    email_verified: true,
    name: "กัญญา ข้าวหอม",
  };

  it("asks Google for an OpenID code with state and an S256 challenge", () => {
    const url = new URL(
      googleOAuth(config).authorizationUrl({
        state: "state-1",
        codeChallenge: "challenge-1",
        redirectUri: "https://app.example/auth/google/callback",
      }),
    );

    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: config.clientId,
      redirect_uri: "https://app.example/auth/google/callback",
      response_type: "code",
      scope: "openid email profile",
      state: "state-1",
      code_challenge: "challenge-1",
      code_challenge_method: "S256",
      prompt: "select_account",
    });
  });

  it("exchanges the code with the verifier and reads the profile from the ID token", async () => {
    const { calls, fetcher } = stubFetch(() => Response.json({ id_token: idToken(validClaims) }));

    const profile = await googleOAuth(config, fetcher).exchangeCode({
      code: "code-1",
      codeVerifier: "verifier-1",
      redirectUri: "https://app.example/auth/google/callback",
    });

    expect(profile).toEqual({ googleId: "1234567890", email: "kanya@example.com", name: "กัญญา ข้าวหอม" });
    expect(calls[0]!.url).toBe("https://oauth2.googleapis.com/token");
    expect(Object.fromEntries(calls[0]!.body)).toEqual({
      code: "code-1",
      code_verifier: "verifier-1",
      client_id: config.clientId,
      client_secret: "client-secret",
      redirect_uri: "https://app.example/auth/google/callback",
      grant_type: "authorization_code",
    });
  });

  it("names the person after their email when Google has no name", async () => {
    const { name: _, ...claims } = validClaims;
    const { fetcher } = stubFetch(() => Response.json({ id_token: idToken(claims) }));

    const profile = await googleOAuth(config, fetcher).exchangeCode({
      code: "c",
      codeVerifier: "v",
      redirectUri: "r",
    });

    expect(profile.name).toBe("kanya");
  });

  it.each([
    ["another client's token", { aud: "someone-else" }],
    ["another issuer", { iss: "https://evil.example" }],
    ["an unverified email", { email_verified: false }],
    ["no subject", { sub: "" }],
  ])("refuses %s", async (_, override) => {
    const { fetcher } = stubFetch(() => Response.json({ id_token: idToken({ ...validClaims, ...override }) }));

    await expect(
      googleOAuth(config, fetcher).exchangeCode({ code: "c", codeVerifier: "v", redirectUri: "r" }),
    ).rejects.toThrow();
  });

  it("throws when Google refuses the code", async () => {
    const { fetcher } = stubFetch(() => Response.json({ error: "invalid_grant" }, { status: 400 }));

    await expect(
      googleOAuth(config, fetcher).exchangeCode({ code: "c", codeVerifier: "v", redirectUri: "r" }),
    ).rejects.toThrow();
  });
});

describe("webRisk", () => {
  it("asks uris:search about malware, social engineering and unwanted software", async () => {
    const { calls, fetcher } = stubFetch(() => Response.json({}));

    const threats = await webRisk("api-key", fetcher).lookup("https://example.com/a?b=c&d=e");

    expect(threats).toEqual([]);
    const url = new URL(calls[0]!.url);
    expect(url.origin + url.pathname).toBe("https://webrisk.googleapis.com/v1/uris:search");
    expect(url.searchParams.getAll("threatTypes")).toEqual([
      "MALWARE",
      "SOCIAL_ENGINEERING",
      "UNWANTED_SOFTWARE",
    ]);
    expect(url.searchParams.get("uri")).toBe("https://example.com/a?b=c&d=e");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  it("returns the threats Web Risk reports", async () => {
    const { fetcher } = stubFetch(() =>
      Response.json({
        threat: {
          threatTypes: ["SOCIAL_ENGINEERING", "MALWARE"],
          expireTime: "2026-09-28T03:10:00Z",
        },
      }),
    );

    expect(await webRisk("api-key", fetcher).lookup("https://evil.example/")).toEqual([
      "malware",
      "social_engineering",
    ]);
  });

  it("throws when Web Risk can't answer", async () => {
    const { fetcher } = stubFetch(() => new Response("quota", { status: 429 }));

    await expect(webRisk("api-key", fetcher).lookup("https://example.com/")).rejects.toThrow();
  });
});
