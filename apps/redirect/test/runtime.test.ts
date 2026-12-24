// Guards the test runtime itself: if the Cache API silently did nothing here,
// the freshness tests in redirect.test.ts could pass without testing the cache.
import { describe, expect, it } from "vitest";

describe("test runtime", () => {
  it("stores and returns Cache API entries", async () => {
    const key = `https://cache-check.test/${crypto.randomUUID()}`;
    await caches.default.put(
      key,
      new Response("cached", { headers: { "Cache-Control": "max-age=60" } }),
    );
    const hit = await caches.default.match(key);
    expect(await hit?.text()).toBe("cached");
  });
});
