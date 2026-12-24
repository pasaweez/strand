import { defineConfig } from "astro/config";

// Static output only: the site has no server code and no bindings. Wrangler
// serves dist/ as static assets (wrangler.jsonc).
export default defineConfig({
  site: "https://strand.example",
  output: "static",
  trailingSlash: "always",
});
