import type { D1Migration } from "cloudflare:test";
import type { AppEnv } from "../../src/worker/env.ts";

// Types `env` from "cloudflare:workers" inside tests.
declare global {
  namespace Cloudflare {
    interface Env extends AppEnv {
      TEST_MIGRATIONS: D1Migration[];
    }
  }

  // The app's program also loads the DOM library, whose CacheStorage lacks the
  // Workers runtime's `caches.default`. The cross-seam tests run core's
  // redirect, which uses it.
  interface CacheStorage {
    readonly default: Cache;
  }
}
