import type { WebRisk, WebRiskThreat } from "./web-risk.ts";
import type { BotCheck } from "./turnstile.ts";

export interface FakeBotCheck extends BotCheck {
  /** Every token it was asked to verify, in order. */
  tokens(): string[];
}

/** Passes or fails every token; with `"error"`, every check throws instead. */
export function fakeTurnstile(verdict: "pass" | "fail" | "error" = "pass"): FakeBotCheck {
  const seen: string[] = [];
  return {
    async verify(token) {
      seen.push(token);
      if (verdict === "error") throw new Error("Turnstile unavailable (fake)");
      return verdict === "pass";
    },
    tokens: () => [...seen],
  };
}

export interface FakeWebRisk extends WebRisk {
  /** Every URL it was asked about, in order. */
  lookups(): string[];
}

/**
 * Knows the threats in `threats` by URL and nothing else. With `fail`, every
 * lookup throws instead.
 */
export function fakeWebRisk(
  options: { threats?: Record<string, WebRiskThreat[]>; fail?: boolean } = {},
): FakeWebRisk {
  const seen: string[] = [];
  return {
    async lookup(url) {
      seen.push(url);
      if (options.fail) throw new Error("Web Risk unavailable (fake)");
      return options.threats?.[url] ?? [];
    },
    lookups: () => [...seen],
  };
}
