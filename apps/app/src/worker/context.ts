import type { SignedIn } from "@strand/core/workspaces";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { AppEnv } from "./env.ts";

export interface AppContext {
  Bindings: AppEnv;
  Variables: { signedIn: SignedIn };
}

/** Error codes the client can rely on. */
export type ErrorCode =
  | "unauthorized"
  | "forbidden"
  | "unsupported_media_type"
  | "invalid_request"
  | "not_found"
  | "internal_error";

export function apiError<Status extends ContentfulStatusCode>(
  c: Context,
  status: Status,
  code: ErrorCode,
  message: string,
) {
  return c.json({ error: { code, message } }, status);
}
