import { build } from "astro";
import { fileURLToPath } from "node:url";

// A made-up app origin, so the tests also show the setting reaches every link.
export const APP_ORIGIN = "https://app.test";

export async function setup() {
  process.env.PUBLIC_APP_ORIGIN = APP_ORIGIN;
  await build({ root: fileURLToPath(new URL("..", import.meta.url)), logLevel: "error" });
}
