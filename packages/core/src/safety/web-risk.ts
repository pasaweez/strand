/** The threat types Strand asks Web Risk about. */
export const WEB_RISK_THREATS = ["malware", "social_engineering", "unwanted_software"] as const;
export type WebRiskThreat = (typeof WEB_RISK_THREATS)[number];

/** The URL-safety port. The real adapter asks Google Web Risk; tests use `fakeWebRisk`. */
export interface WebRisk {
  /** The threats Web Risk knows for `url`; empty when it knows none. Throws when it can't check. */
  lookup(url: string): Promise<WebRiskThreat[]>;
}

const SEARCH_URL = "https://webrisk.googleapis.com/v1/uris:search";

export function webRisk(apiKey: string, fetcher: typeof fetch = fetch): WebRisk {
  return {
    async lookup(url) {
      const params = new URLSearchParams();
      for (const threat of WEB_RISK_THREATS) params.append("threatTypes", threat.toUpperCase());
      params.set("uri", url);
      params.set("key", apiKey);
      const response = await fetcher(`${SEARCH_URL}?${params}`);
      if (!response.ok) throw new Error(`Web Risk returned ${response.status}`);
      // An empty object means no known threat.
      const result: { threat?: { threatTypes?: unknown } } = await response.json();
      const found = result.threat?.threatTypes;
      if (!Array.isArray(found)) return [];
      return WEB_RISK_THREATS.filter((threat) => found.includes(threat.toUpperCase()));
    },
  };
}
