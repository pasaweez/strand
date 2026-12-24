import type { Plan } from "../db/schema.ts";

export type { Plan } from "../db/schema.ts";

export interface PlanLimits {
  customDomains: number;
  trackedClicksPerMonth: number;
  seats: number;
  /** How many days back reports go. */
  historyDays: number;
}

// The one place Plan limits are defined; specs/launch/spec.md explains them.
const LIMITS: Record<Plan, PlanLimits> = {
  free: { customDomains: 1, trackedClicksPerMonth: 5_000, seats: 1, historyDays: 30 },
  starter: { customDomains: 3, trackedClicksPerMonth: 50_000, seats: 1, historyDays: 365 },
  pro: { customDomains: 10, trackedClicksPerMonth: 250_000, seats: 3, historyDays: 365 },
  agency: { customDomains: 50, trackedClicksPerMonth: 1_000_000, seats: 10, historyDays: 730 },
};

export function planLimits(plan: Plan): PlanLimits {
  return LIMITS[plan];
}

/** What a Plan costs in whole US dollars. Payments aren't open, so this is only shown. */
export interface PlanPrice {
  monthly: number;
  yearly: number;
}

// The one place Plan prices are defined, next to the limits.
const PRICES: Record<Plan, PlanPrice> = {
  free: { monthly: 0, yearly: 0 },
  starter: { monthly: 5, yearly: 50 },
  pro: { monthly: 15, yearly: 150 },
  agency: { monthly: 45, yearly: 450 },
};

export function planPrice(plan: Plan): PlanPrice {
  return PRICES[plan];
}
