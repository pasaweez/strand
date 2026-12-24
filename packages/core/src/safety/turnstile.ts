/** The bot-check port. The real adapter asks Turnstile; tests use `fakeTurnstile`. */
export interface BotCheck {
  /** Whether a widget token proves a person. Throws when the check can't be made. */
  verify(token: string): Promise<boolean>;
}

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function turnstile(secret: string, fetcher: typeof fetch = fetch): BotCheck {
  return {
    async verify(token) {
      // The visitor's IP is optional for siteverify and is never sent.
      const response = await fetcher(SITEVERIFY_URL, {
        method: "POST",
        body: new URLSearchParams({ secret, response: token }),
      });
      if (!response.ok) throw new Error(`Turnstile siteverify returned ${response.status}`);
      const result: { success?: unknown } = await response.json();
      return result.success === true;
    },
  };
}
