const MAX_LENGTH = 2048;

/**
 * The destination as it will be stored, or null when it can't be one: not
 * http or https, unparseable, carrying a user name or password (a way to
 * disguise the real host), or longer than 2,048 characters once normalized.
 * Parsing puts an internationalized hostname in punycode.
 */
export function normalizeDestination(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (url.href.length > MAX_LENGTH) return null;
  return url;
}

/** A hostname compared as a Link host: lowercase, without a trailing dot. */
export function comparableHost(hostname: string): string {
  return hostname.toLowerCase().replace(/\.$/, "");
}
