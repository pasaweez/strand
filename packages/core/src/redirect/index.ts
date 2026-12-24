import { recordClick, type ClickWriter } from "../analytics/index.ts";
import { systemClock, type Clock } from "../clock.ts";
import { isValidSlug } from "../links/slug.ts";
import { lookupLink } from "./lookup.ts";
import { renderPage, type PageKind } from "./pages.ts";

export interface RedirectEnv {
  DB: D1Database;
  /** The Analytics Engine dataset that receives one data point per Click. */
  CLICKS: ClickWriter;
  /** Test-only clock override. Production uses the system clock. */
  CLOCK?: Clock;
  /** The Short domain's hostname. Its root redirects to the site. */
  SHORT_DOMAIN: string;
  /** The Strand site's origin, with no trailing slash. */
  SITE_URL: string;
  /** The App Worker's origin, with no trailing slash. Pages link to its report page. */
  APP_URL: string;
}

export async function handleRedirect(
  request: Request,
  env: RedirectEnv,
  ctx: ExecutionContext,
): Promise<Response> {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();
  const siteUrl = `${env.SITE_URL}/`;
  // The requested address goes only into the report link, never into the page
  // text, so a crafted path can't put words on a Strand-branded page. The query
  // string is left out, so `s=qr` never reaches the report.
  const requested = encodeURIComponent(`https://${host}${url.pathname}`);
  const reportUrl = `${env.APP_URL}/report?url=${requested}`;
  const page = (kind: PageKind) => renderPage(kind, { reportUrl, siteUrl });

  if (url.pathname === "/" && host === env.SHORT_DOMAIN.toLowerCase()) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: siteUrl,
        "Cache-Control": "private, max-age=0",
      },
    });
  }

  // The slug is exactly one path segment. Anything else is a 404 without
  // touching the cache or D1.
  const slug = url.pathname.slice(1);
  if (!isValidSlug(slug)) return page("notFound");

  const clock = env.CLOCK ?? systemClock;
  const result = await lookupLink(env.DB, clock, ctx, host, slug);
  if (result === "unavailable") return page("unavailable");
  const { link } = result;

  switch (link?.status) {
    case "active":
      ctx.waitUntil(
        recordClick(env.CLICKS, { request, link, at: clock.now() }),
      );
      // The destination is used as stored: the request's query string,
      // including `s=qr`, is never forwarded.
      return new Response(null, {
        status: 302,
        headers: {
          Location: link.destination,
          // Browsers must not pin an old destination.
          "Cache-Control": "private, max-age=0",
        },
      });
    case "flagged":
    case "suspended":
      return page(link.status);
    default:
      return page("notFound");
  }
}
