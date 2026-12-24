// The one slug rule for every Link: random and custom slugs both use this
// alphabet, 1 to 50 characters, case-sensitive. Link creation and the redirect
// must agree, or a created Link would never resolve.
const SLUG_PATTERN = /^[A-Za-z0-9_-]{1,50}$/;

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

// Lowercase letters and digits without the look-alikes 0 o 1 l i, so a
// random slug can be read out or typed from print.
const RANDOM_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const RANDOM_LENGTH = 7;

export function randomSlug(): string {
  // 256 is not a multiple of the alphabet's size, so bytes past the last
  // whole multiple are skipped to keep every character equally likely.
  const limit = 256 - (256 % RANDOM_ALPHABET.length);
  let slug = "";
  while (slug.length < RANDOM_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(RANDOM_LENGTH))) {
      if (byte < limit && slug.length < RANDOM_LENGTH) slug += RANDOM_ALPHABET[byte % RANDOM_ALPHABET.length];
    }
  }
  return slug;
}

// Paths a Link host answers for itself, and words kept for Strand. Matched
// without regard to case, so `Admin` is reserved too.
const RESERVED_SLUGS = new Set([
  "favicon.ico",
  "robots.txt",
  ".well-known",
  "admin",
  "api",
  "assets",
  "auth",
  "login",
  "new",
  "report",
  "static",
  "www",
]);

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug.toLowerCase());
}
