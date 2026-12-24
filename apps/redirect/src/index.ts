import { handleRedirect, type RedirectEnv } from "@strand/core/redirect";

export default {
  fetch: (request, env, ctx) => handleRedirect(request, env, ctx),
} satisfies ExportedHandler<RedirectEnv>;
