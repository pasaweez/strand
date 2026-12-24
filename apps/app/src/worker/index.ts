import { app } from "./app.ts";
import type { AppEnv } from "./env.ts";

export type { AppType } from "./app.ts";

export default {
  fetch: app.fetch,
} satisfies ExportedHandler<AppEnv>;
