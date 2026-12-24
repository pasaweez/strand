// Pages the Redirect Worker serves instead of a 302. Each is self-contained:
// inline CSS, no scripts and no outside requests, so the brand fonts are only
// used where the visitor already has them installed. Public copy never names
// the tech stack.

export type PageKind = "flagged" | "suspended" | "notFound" | "unavailable";

// English only for now (ADR 0007). Thai can come back as a second entry in
// COPY, chosen per request.
type Language = "en";
const LANGUAGE: Language = "en";

const PAGES: Record<PageKind, { status: number; warning?: true; retryAfter?: string }> = {
  flagged: { status: 403, warning: true },
  suspended: { status: 451, warning: true },
  notFound: { status: 404 },
  unavailable: { status: 503, retryAfter: "60" },
};

interface Copy {
  title: string;
  body: string;
}

const COPY: Record<Language, Record<PageKind, Copy> & { report: string }> = {
  en: {
    flagged: {
      title: "This link may be unsafe",
      body: "Its destination was flagged as possibly harmful, for example phishing or malware. Strand won't open it or show where it leads.",
    },
    suspended: {
      title: "This link has been suspended",
      body: "It broke Strand's terms of use, so Strand won't open it or show where it leads.",
    },
    notFound: {
      title: "Link not found",
      body: "The link may be mistyped, or it may have been removed. Check with whoever shared it.",
    },
    unavailable: {
      title: "This link is temporarily unavailable",
      body: "Something went wrong on our side. Please try again in a minute.",
    },
    report: "Report abuse",
  },
};

export interface PageInput {
  /** The report page, prefilled with the requested address. */
  reportUrl: string;
  /** The Strand site's home. */
  siteUrl: string;
}

export function renderPage(kind: PageKind, input: PageInput): Response {
  const headers = new Headers({
    "Content-Type": "text/html; charset=utf-8",
    "Content-Language": LANGUAGE,
    "Cache-Control": "no-store",
    // Inline CSS is all a page may load: no scripts, frames, forms or outside requests.
    "Content-Security-Policy":
      "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    "X-Robots-Tag": "noindex",
    // Links out send no Referer; the report link names the Link in its query instead.
    "Referrer-Policy": "no-referrer",
  });
  const { status, retryAfter } = PAGES[kind];
  if (retryAfter) headers.set("Retry-After", retryAfter);
  return new Response(html(kind, input), { status, headers });
}

function html(kind: PageKind, { reportUrl, siteUrl }: PageInput) {
  const copy = COPY[LANGUAGE];
  const { title, body } = copy[kind];
  const { status, warning } = PAGES[kind];
  return `<!doctype html>
<html lang="${LANGUAGE}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)} · Strand</title>
<style>
:root{--cream:#F7F5F0;--ink:#16181D;--muted:#5B5F68;--line:#E4E0D6;--orange:#F25C2A;--orange-dark:#B8410F;--card:#FFFFFF}
@media (prefers-color-scheme:dark){:root{--cream:#16181D;--ink:#F7F5F0;--muted:#A9ACB3;--line:#2C2F36;--card:#1E2026;--orange-dark:#F58A62}}
*{box-sizing:border-box}
html,body{margin:0}
body{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;padding:24px 16px;background:var(--cream);color:var(--ink);font:16px/1.6 "IBM Plex Sans Thai","Noto Sans Thai",Tahoma,system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:100%;max-width:480px;background:var(--card);border:1px solid var(--line);border-top:4px solid var(--orange);border-radius:12px;padding:32px 28px}
main.warning{border-top-color:var(--orange-dark)}
.mark{display:inline-block;margin:0 0 16px;padding:2px 10px;border-radius:999px;background:var(--orange);color:#fff;font:600 12px/1.8 ui-monospace,"JetBrains Mono",Menlo,Consolas,monospace;letter-spacing:.04em}
.warning .mark{background:var(--orange-dark);color:var(--card)}
h1{margin:0 0 12px;font-size:24px;line-height:1.3;font-weight:700}
p{margin:0;color:var(--muted)}
footer{display:flex;gap:20px;font-size:14px}
a{color:var(--muted)}
a:hover,a:focus-visible{color:var(--orange-dark)}
.brand{color:var(--ink);font-weight:700;text-decoration:none}
</style>
</head>
<body>
<main${warning ? ' class="warning"' : ""}>
<div class="mark">${status}</div>
<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(body)}</p>
</main>
<footer>
<a class="brand" href="${escapeHtml(siteUrl)}">Strand</a>
<a href="${escapeHtml(reportUrl)}">${escapeHtml(copy.report)}</a>
</footer>
</body>
</html>
`;
}

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
