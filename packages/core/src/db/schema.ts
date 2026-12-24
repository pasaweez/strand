import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { WEB_RISK_THREATS } from "../safety/web-risk.ts";

// Times are Unix epoch milliseconds. Migrations are additive-only.

export const PLANS = ["free", "starter", "pro", "agency"] as const;
export type Plan = (typeof PLANS)[number];

export const WORKSPACE_STATUSES = ["active", "suspended"] as const;
export type WorkspaceStatus = (typeof WORKSPACE_STATUSES)[number];

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  googleId: text("google_id").notNull().unique(),
  createdAt: integer("created_at").notNull(),
});

export const workspaces = sqliteTable(
  "workspaces",
  {
    id: text("id").primaryKey(),
    ownerUserId: text("owner_user_id")
      .notNull()
      .references(() => users.id),
    name: text("name").notNull(),
    plan: text("plan", { enum: PLANS })
      .notNull()
      .default("free"),
    status: text("status", { enum: WORKSPACE_STATUSES })
      .notNull()
      .default("active"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("workspaces_owner_user_id_idx").on(t.ownerUserId)],
);

export const LINK_STATUSES = ["active", "flagged", "suspended", "deleted"] as const;
export type LinkStatus = (typeof LINK_STATUSES)[number];

export const links = sqliteTable(
  "links",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id),
    // The Link host, lowercased: the Short domain or a Custom domain.
    host: text("host").notNull(),
    slug: text("slug").notNull(),
    destination: text("destination").notNull(),
    status: text("status", { enum: LINK_STATUSES }).notNull().default("active"),
    // JSON array of tag strings.
    tags: text("tags", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("links_host_slug_idx").on(t.host, t.slug),
    index("links_workspace_id_idx").on(t.workspaceId),
    // The Link list: a Workspace's Links, newest first.
    index("links_workspace_created_idx").on(t.workspaceId, t.createdAt, t.id),
  ],
);

export const URL_VERDICTS = ["safe", ...WEB_RISK_THREATS] as const;
export type UrlVerdict = (typeof URL_VERDICTS)[number];

// The Web Risk verdict cache, keyed by the SHA-256 of the normalized URL.
export const urlChecks = sqliteTable("url_checks", {
  urlHash: text("url_hash").primaryKey(),
  verdict: text("verdict", { enum: URL_VERDICTS }).notNull(),
  checkedAt: integer("checked_at").notNull(),
});

export const auditLog = sqliteTable(
  "audit_log",
  {
    id: text("id").primaryKey(),
    // Who did it, as `user:<id>`.
    actor: text("actor").notNull(),
    // What happened, such as `link.create`.
    action: text("action").notNull(),
    // What it happened to, such as `link:<id>`.
    target: text("target").notNull(),
    at: integer("at").notNull(),
  },
  (t) => [index("audit_log_target_idx").on(t.target)],
);
