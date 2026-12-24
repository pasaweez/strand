import { createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { seedLink } from "@strand/core/testing";
import { expect, it } from "vitest";
import worker from "../src/index.ts";

it("hands requests to core's handleRedirect", async () => {
  await seedLink(env.DB, {
    host: "adapter.example",
    slug: "x",
    destination: "https://example.com/x",
  });
  const ctx = createExecutionContext();

  const response = await worker.fetch(new Request("https://adapter.example/x"), env, ctx);
  await waitOnExecutionContext(ctx);

  expect(response.status).toBe(302);
  expect(response.headers.get("Location")).toBe("https://example.com/x");
});
