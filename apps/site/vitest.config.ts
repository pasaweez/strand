import { defineConfig } from "vitest/config";

// The tests read the built pages, so the site is built once before they run.
export default defineConfig({
  test: {
    globalSetup: ["./test/build.ts"],
  },
});
