import { hc, type InferResponseType } from "hono/client";
import type { AppType } from "../worker/app.ts";

/** The typed client for the App Worker's `/api` and `/auth` routes. */
export const client = hc<AppType>(window.location.origin);

/** What `GET /api/me` returns: the signed-in user, their Workspace and its Plan limits. */
export type WorkspaceOwner = InferResponseType<typeof client.api.me.$get, 200>;

/** One page of `GET /api/links`: the Workspace's Links, newest first. */
export type LinkPage = InferResponseType<typeof client.api.links.$get, 200>;

export type LinkView = LinkPage["links"][number];

/** A Link as people read it: Link host and slug, without the scheme. */
export function linkAddress(link: Pick<LinkView, "host" | "slug">): string {
  return `${link.host}/${link.slug}`;
}
