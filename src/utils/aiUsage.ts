/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI Usage Quota Utility
 * ─────────────────────
 * Pure localStorage-backed quota management.
 * No React imports. Safe to call from any context.
 */

import {
  AIUsageRecord,
  PricingTier,
  FREE_DAILY_AI_LIMIT,
  PRO_MONTHLY_AI_LIMIT,
} from "../types";

const STORAGE_KEY = "nudgefile_ai_usage";
const OLD_STORAGE_KEY = "renamer_ai_usage";

// Safe migration of local storage keys
try {
  const oldData = localStorage.getItem(OLD_STORAGE_KEY);
  if (oldData && !localStorage.getItem(STORAGE_KEY)) {
    localStorage.setItem(STORAGE_KEY, oldData);
  }
} catch (e) {}

// ─── Helpers ────────────────────────────────────────────────────────────────

function todayISO(): string {
  return new Date().toISOString().split("T")[0]; // "YYYY-MM-DD"
}

function currentYear(): number {
  return new Date().getFullYear();
}

function currentMonth(): number {
  return new Date().getMonth() + 1; // 1-12
}

function makeEmptyRecord(): AIUsageRecord {
  return {
    dailyCount: 0,
    dailyDate: todayISO(),
    monthlyCount: 0,
    monthlyYear: currentYear(),
    monthlyMonth: currentMonth(),
  };
}

function resetDailyIfNeeded(record: AIUsageRecord): AIUsageRecord {
  if (record.dailyDate !== todayISO()) {
    return {
      ...record,
      dailyCount: 0,
      dailyDate: todayISO(),
    };
  }
  return record;
}

function resetMonthlyIfNeeded(record: AIUsageRecord): AIUsageRecord {
  const y = currentYear();
  const m = currentMonth();
  if (record.monthlyYear !== y || record.monthlyMonth !== m) {
    return {
      ...record,
      monthlyCount: 0,
      monthlyYear: y,
      monthlyMonth: m,
    };
  }
  return record;
}

// ─── Public API ─────────────────────────────────────────────────────────────

/**
 * Read the current AI usage record from localStorage.
 * Automatically resets stale daily / monthly counts.
 */
export function getAIUsage(): AIUsageRecord {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return makeEmptyRecord();
    let record: AIUsageRecord = JSON.parse(raw);
    record = resetDailyIfNeeded(record);
    record = resetMonthlyIfNeeded(record);
    return record;
  } catch {
    return makeEmptyRecord();
  }
}

/**
 * Increment both daily and monthly counters by 1.
 * Writes back to localStorage and returns the updated record.
 */
export function incrementAIUsage(): AIUsageRecord {
  let record = getAIUsage();
  record = {
    ...record,
    dailyCount: record.dailyCount + 1,
    monthlyCount: record.monthlyCount + 1,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Storage quota exceeded — ignore silently
  }
  return record;
}

/**
 * Reset usage counters (e.g. after plan upgrade or for testing).
 */
export function resetAIUsage(): AIUsageRecord {
  const record = makeEmptyRecord();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {}
  return record;
}

export interface AIQuotaStatus {
  /** How many AI calls remain today (only relevant for Free plan) */
  dailyRemaining: number;
  /** How many AI calls remain this month (relevant for Pro plan) */
  monthlyRemaining: number;
  /**
   * Whether the user can make a cloud AI call right now.
   * AI+ plan always returns true.
   */
  canUseCloudAI: boolean;
  /** Human-readable reason when canUseCloudAI is false */
  limitReason: string;
  /** The mode that should be shown in the UI */
  effectiveMode: "cloud" | "local_fallback";
}

/**
 * Derive quota status for a given pricing tier from the current usage record.
 */
export function getQuotaStatus(tier: PricingTier, usage?: AIUsageRecord): AIQuotaStatus {
  const record = usage ?? getAIUsage();

  if (tier === "ai_plus") {
    return {
      dailyRemaining: Infinity,
      monthlyRemaining: Infinity,
      canUseCloudAI: true,
      limitReason: "",
      effectiveMode: "cloud",
    };
  }

  if (tier === "pro") {
    const monthlyRemaining = Math.max(0, PRO_MONTHLY_AI_LIMIT - record.monthlyCount);
    const canUse = monthlyRemaining > 0;
    return {
      dailyRemaining: Infinity, // Pro has no daily cap
      monthlyRemaining,
      canUseCloudAI: canUse,
      limitReason: canUse ? "" : "Monthly AI rename limit reached.",
      effectiveMode: canUse ? "cloud" : "local_fallback",
    };
  }

  // Free plan
  const dailyRemaining = Math.max(0, FREE_DAILY_AI_LIMIT - record.dailyCount);
  const canUse = dailyRemaining > 0;
  return {
    dailyRemaining,
    monthlyRemaining: Infinity, // Free has no monthly cap (only daily)
    canUseCloudAI: canUse,
    limitReason: canUse ? "" : "Daily AI rename limit reached.",
    effectiveMode: canUse ? "cloud" : "local_fallback",
  };
}

/**
 * Convenience: returns a formatted quota label for display in the UI.
 * e.g. "14 / 20 today"  |  "120 / 500 this month"  |  "Unlimited Cloud AI"
 */
export function getQuotaLabel(tier: PricingTier, usage?: AIUsageRecord): string {
  const record = usage ?? getAIUsage();
  if (tier === "ai_plus") return "Unlimited Cloud AI";
  if (tier === "pro") {
    return `${record.monthlyCount} / ${PRO_MONTHLY_AI_LIMIT} this month`;
  }
  return `${record.dailyCount} / ${FREE_DAILY_AI_LIMIT} today`;
}
