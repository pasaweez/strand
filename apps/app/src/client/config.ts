// Public build-time settings. Kept here rather than in a .env file, because
// Wrangler would also load a .env file as the Worker's local secrets.
export const config = {
  /**
   * Turnstile's public site key for the sign-in widget. Development and tests
   * use Turnstile's documented test key, which always passes.
   */
  turnstileSiteKey: import.meta.env.PROD
    ? "[Turnstile site key]" // placeholder until the production widget exists (specs/launch/issues/01-production-deploy.md)
    : "1x00000000000000000000AA",
  /** The Strand site's origin, for the terms and privacy pages. */
  siteUrl: "https://strand.example",
};
