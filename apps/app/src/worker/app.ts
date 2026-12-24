import { loadWorkspaceOwner } from "@strand/core/workspaces";
import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { auth } from "./auth.ts";
import { apiError, type AppContext } from "./context.ts";
import { linkRoutes } from "./links.ts";
import { endSession, requireSession, unauthorized } from "./session.ts";

const READS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Every Worker response: never indexed, never cached unless a route says so. */
const privateResponses = createMiddleware<AppContext>(async (c, next) => {
  await next();
  c.res.headers.set("X-Robots-Tag", "noindex");
  if (!c.res.headers.has("Cache-Control")) c.res.headers.set("Cache-Control", "no-store");
});

/** CSRF: requests that change something must come from a page on this origin. */
const sameOrigin = createMiddleware<AppContext>(async (c, next) => {
  if (!READS.has(c.req.method) && c.req.header("Origin") !== new URL(c.req.url).origin) {
    return apiError(c, 403, "forbidden", "This request must come from Strand.");
  }
  await next();
});

/**
 * Mutating API requests must be JSON, which a cross-site form can't send.
 * A request with no body (such as a DELETE) has nothing to check.
 */
const jsonBody = createMiddleware<AppContext>(async (c, next) => {
  const contentType = c.req.header("Content-Type");
  const hasBody = c.req.raw.body !== null || contentType !== undefined;
  const mediaType = contentType?.split(";")[0]?.trim().toLowerCase();
  if (!READS.has(c.req.method) && hasBody && mediaType !== "application/json") {
    return apiError(c, 415, "unsupported_media_type", "Send the request body as JSON.");
  }
  await next();
});

export const app = new Hono<AppContext>();

app.use(privateResponses);
app.use("/auth/*", sameOrigin);
app.use("/api/*", sameOrigin, jsonBody);

const routes = app
  .route("/auth", auth)
  .get("/api/me", requireSession, async (c) => {
    const owner = await loadWorkspaceOwner(c.env.DB, c.var.signedIn);
    if (!owner) {
      // The user or Workspace was removed by hand, so the session is void.
      endSession(c);
      return unauthorized(c);
    }
    return c.json({ ...owner, shortDomain: c.env.SHORT_DOMAIN }, 200);
  })
  .route("/api/links", linkRoutes);

app.notFound((c) => apiError(c, 404, "not_found", "Not found."));

app.onError((error, c) => {
  console.error("Unhandled error:", error.message);
  return apiError(c, 500, "internal_error", "Something went wrong. Please try again.");
});

/** The routes' types, for the client's `hc<AppType>`. */
export type AppType = typeof routes;
