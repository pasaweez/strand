import { createLink, listLinks, type CreateLinkError } from "@strand/core/links";
import { Hono } from "hono";
import { validator } from "hono/validator";
import { apiError, type AppContext } from "./context.ts";
import { ports } from "./env.ts";
import { requireSession } from "./session.ts";

interface CreateLinkBody {
  destination: string;
  /** A custom slug; empty or left out for a random one. */
  slug?: string;
}

const createLinkBody = validator("json", (value, c) => {
  const body = value as Record<string, unknown> | null;
  const destination = body?.destination;
  const slug = body?.slug;
  if (typeof destination !== "string" || (slug !== undefined && typeof slug !== "string")) {
    return apiError(c, 400, "invalid_request", "Send a destination and, optionally, a slug.");
  }
  const valid: CreateLinkBody = { destination, slug: slug || undefined };
  return valid;
});

// The HTTP status and English message for each refusal. The client shows its
// own message for each code in the user's language.
const REFUSALS = {
  workspace_suspended: [403, "This Workspace is suspended, so it can't create links."],
  invalid_destination: [400, "Enter a full web address that starts with http:// or https://."],
  slug_invalid: [400, "Use 1 to 50 letters, digits, - or _. Some words are reserved."],
  slug_taken: [409, "That slug is already taken."],
  destination_blocked: [422, "This destination can't be used because it was flagged as unsafe."],
  check_unavailable: [503, "The safety check is unavailable. Please try again shortly."],
  rate_limited: [429, "New workspaces can create only so many links at first. Please try again later."],
} as const satisfies Record<CreateLinkError["code"], readonly [number, string]>;

export const linkRoutes = new Hono<AppContext>()
  .use(requireSession)
  .get("/", async (c) => {
    const page = await listLinks(c.env.DB, c.var.signedIn.workspaceId, {
      cursor: c.req.query("cursor"),
    });
    if (page === "invalid_cursor") {
      return apiError(c, 400, "invalid_request", "This page of links no longer exists.");
    }
    return c.json(page, 200);
  })
  .post("/", createLinkBody, async (c) => {
    const { clock, webRisk } = ports(c.env);
    const result = await createLink(
      {
        d1: c.env.DB,
        clock,
        webRisk,
        shortDomain: c.env.SHORT_DOMAIN,
        blockedHosts: c.env.BLOCKED_HOSTS,
        randomSlug: c.env.RANDOM_SLUG,
      },
      c.var.signedIn,
      c.req.valid("json"),
    );
    if (result.ok) return c.json({ link: result.link }, 201);

    const { error } = result;
    const [status, message] = REFUSALS[error.code];
    if (error.code === "check_unavailable") c.header("Retry-After", "30");
    if (error.code === "rate_limited") {
      c.header("Retry-After", String(Math.ceil((error.retryAt - clock.now()) / 1000)));
    }
    return c.json({ error: { ...error, message } }, status);
  });
