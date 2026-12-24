// Sample Worker responses (fictional sample data). The client tests' MSW
// handlers answer with these, and the Worker tests check that the real
// responses have the same shape, so a changed response breaks both suites.
import type { LinkPage, LinkView, WorkspaceOwner } from "../../src/client/api.ts";

// The designs' placeholder Short domain; the real one isn't bought yet.
const SHORT_DOMAIN = "short.example";

export const sampleOwner = {
  user: { id: "sample-user", name: "Kanya (sample)", email: "kanya@khaohom.example" },
  workspace: { id: "sample-workspace", name: "Khao Hom Shop", plan: "free", status: "active" },
  limits: { customDomains: 1, trackedClicksPerMonth: 5000, seats: 1, historyDays: 30 },
  shortDomain: SHORT_DOMAIN,
} satisfies WorkspaceOwner;

export const sampleLink = {
  id: "sample-link",
  host: SHORT_DOMAIN,
  slug: "custard",
  url: `https://${SHORT_DOMAIN}/custard`,
  destination: "https://khaohom.example/collections/pumpkin-custard-set",
  status: "active",
  createdAt: Date.UTC(2026, 8, 28, 3, 0, 0),
} satisfies LinkView;

export const sampleLinkPage = {
  links: [sampleLink],
  nextCursor: "sample-cursor",
} satisfies LinkPage;

/** A value's structure: each leaf replaced by its type name. */
export function shapeOf(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shapeOf);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shapeOf(item)]));
  }
  return value === null ? "null" : typeof value;
}
