import { systemClock, type Clock } from "@strand/core/clock";
import { turnstile, webRisk, type BotCheck, type WebRisk } from "@strand/core/safety";
import { googleOAuth, type GoogleOAuth } from "@strand/core/workspaces";

export interface AppEnv {
  DB: D1Database;
  /** The Short domain's hostname: the Link host of new Links. */
  SHORT_DOMAIN: string;
  /** Hostnames whose destinations are refused, with everything under them. */
  BLOCKED_HOSTS: string[];
  /** Signs the session and sign-in cookies. Secret. */
  SESSION_SECRET: string;
  GOOGLE_CLIENT_ID: string;
  /** Secret. */
  GOOGLE_CLIENT_SECRET: string;
  /** Secret. */
  TURNSTILE_SECRET: string;
  /** Secret. */
  WEB_RISK_API_KEY: string;
  /** Test-only overrides. Production builds the real adapters from the settings above. */
  CLOCK?: Clock;
  GOOGLE_OAUTH?: GoogleOAuth;
  BOT_CHECK?: BotCheck;
  WEB_RISK?: WebRisk;
  RANDOM_SLUG?: () => string;
}

/** The outside services and clock, real unless a test put a fake in `env`. */
export function ports(env: AppEnv) {
  return {
    clock: env.CLOCK ?? systemClock,
    google:
      env.GOOGLE_OAUTH ??
      googleOAuth({ clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }),
    botCheck: env.BOT_CHECK ?? turnstile(env.TURNSTILE_SECRET),
    webRisk: env.WEB_RISK ?? webRisk(env.WEB_RISK_API_KEY),
  };
}
