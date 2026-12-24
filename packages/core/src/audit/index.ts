import { asc, eq } from "drizzle-orm";
import { db, type Db } from "../db/client.ts";
import { auditLog } from "../db/schema.ts";

export interface AuditEntry {
  /** Who did it, as `user:<id>`. */
  actor: string;
  /** What happened, such as `link.create`. */
  action: string;
  /** What it happened to, such as `link:<id>`. */
  target: string;
  at: number;
}

/** The insert for one entry, to go in the same `batch()` as the change it records. */
export function writeAuditEntry(d: Db, entry: AuditEntry) {
  return d.insert(auditLog).values({ id: crypto.randomUUID(), ...entry });
}

/** Every entry about `target`, oldest first. Maintainers read the log in the D1 console. */
export async function auditEntries(d1: D1Database, target: string): Promise<AuditEntry[]> {
  return db(d1)
    .select({
      actor: auditLog.actor,
      action: auditLog.action,
      target: auditLog.target,
      at: auditLog.at,
    })
    .from(auditLog)
    .where(eq(auditLog.target, target))
    .orderBy(asc(auditLog.at));
}
