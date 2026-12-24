import type { D1Migration } from "cloudflare:test";
import type { RedirectEnv } from "@strand/core/redirect";

// Types `env` from "cloudflare:workers" inside tests.
declare global {
  namespace Cloudflare {
    interface Env extends RedirectEnv {
      TEST_MIGRATIONS: D1Migration[];
    }
  }
}
