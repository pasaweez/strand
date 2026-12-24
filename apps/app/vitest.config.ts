import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      {
        // The Hono app, tested through app.request() in the Workers runtime
        // with real D1 and fake outside services.
        plugins: [
          cloudflareTest(async () => {
            const migrations = await readD1Migrations(
              path.join(import.meta.dirname, "../../packages/core/migrations"),
            );
            return {
              wrangler: { configPath: "./wrangler.jsonc" },
              miniflare: {
                bindings: {
                  TEST_MIGRATIONS: migrations,
                  SESSION_SECRET: "test-session-secret",
                  GOOGLE_CLIENT_SECRET: "test-google-secret",
                  TURNSTILE_SECRET: "test-turnstile-secret",
                  WEB_RISK_API_KEY: "test-web-risk-key",
                  BLOCKED_HOSTS: ["blocked.example", "ร้านปลอม.example"],
                },
              },
            };
          }),
        ],
        test: {
          name: "worker",
          include: ["test/worker/**/*.test.ts"],
          setupFiles: ["./test/worker/apply-migrations.ts"],
        },
      },
      {
        // The React dashboard, tested like a user with MSW at the fetch boundary.
        plugins: [react()],
        // Matches "paths" in tsconfig.json: the dashboard's source, not the Worker's.
        resolve: { alias: { "@": path.join(import.meta.dirname, "src/client") } },
        test: {
          name: "client",
          environment: "jsdom",
          include: ["test/client/**/*.test.tsx"],
          setupFiles: ["./test/client/setup.ts"],
        },
      },
      {
        // The design scanner (tools/avoid-ai-design) over the dashboard's source.
        test: {
          name: "design",
          environment: "node",
          include: ["test/design/**/*.test.ts"],
        },
      },
    ],
  },
});
