// What CI may cost (FR-18): `CI_BUDGET_USD`, 50 by default, for all watched projects together and a calendar month, and
// `CI_GITHUB_INCLUDED_USD`, the usage GitHub's plan includes per account and month (12 on its free plans, 18 on Pro and
// Team). A wrong value stops the app at start instead of watching a budget nobody chose.
export const DEFAULT_CI_BUDGET_USD = 50;
export const DEFAULT_GITHUB_INCLUDED_USD = 12;
const MAX_USD = 1_000_000;
/** The budget is signalled in this many equal steps. */
const THRESHOLD_COUNT = 5;

export interface CiUsageSettings {
  readonly budgetUsd: number;
  readonly githubIncludedUsd: number;
}

interface AmountRule {
  readonly name: string;
  readonly fallback: number;
  readonly min: number;
}

function readAmount(value: string | undefined, { name, fallback, min }: AmountRule): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < min || amount > MAX_USD) {
    throw new Error(`getCiUsageSettings: ${name} must be a number from ${String(min)} to ${String(MAX_USD)}`);
  }
  return amount;
}

export function getCiUsageSettings(env: Readonly<Record<string, string | undefined>>): CiUsageSettings {
  return {
    budgetUsd: readAmount(env.CI_BUDGET_USD, { name: "CI_BUDGET_USD", fallback: DEFAULT_CI_BUDGET_USD, min: 1 }),
    githubIncludedUsd: readAmount(env.CI_GITHUB_INCLUDED_USD, { name: "CI_GITHUB_INCLUDED_USD", fallback: DEFAULT_GITHUB_INCLUDED_USD, min: 0 }),
  };
}

/** The amounts that are signalled: each fifth of the budget, the budget itself last. */
export function getThresholds(budgetUsd: number): number[] {
  return Array.from({ length: THRESHOLD_COUNT }, (_, index) => Math.round((budgetUsd * (index + 1) * 100) / THRESHOLD_COUNT) / 100);
}
