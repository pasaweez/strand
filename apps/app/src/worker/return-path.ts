const BASE = "https://return-path.invalid";

/**
 * The page to open after sign-in. Only a same-origin path is accepted: it
 * starts with a single `/`, has no scheme, and its path has no `//`,
 * backslash or control character, checked before and after decoding.
 * Anything else gives the dashboard. The query string is kept as it is, so a
 * URL passed in it (`/new?url=…`) survives.
 */
export function safeReturnPath(next: string | null | undefined): string {
  if (!next) return "/";
  const path = next.split(/[?#]/, 1)[0]!;
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return "/";
  }
  if (!isSafePath(path) || !isSafePath(decoded)) return "/";
  // Resolving also normalizes dot segments (`/.//x` becomes `//x`), so check
  // the result as well.
  const url = new URL(next, BASE);
  if (url.origin !== BASE || !isSafePath(url.pathname)) return "/";
  return url.pathname + url.search + url.hash;
}

function isSafePath(path: string): boolean {
  return (
    path.startsWith("/") &&
    !path.includes("//") &&
    !path.includes("\\") &&
    // Browsers drop tabs and newlines from URLs, which can turn `/\t/x` into `//x`.
    !/[\u0000-\u001f\u007f]/.test(path)
  );
}
