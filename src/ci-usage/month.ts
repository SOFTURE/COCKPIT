// The calendar month CI is billed for, in UTC as the runner providers count it.
export interface BillingMonth {
  /** `YYYY-MM`. */
  readonly key: string;
  readonly start: Date;
  readonly end: Date;
}

export function getBillingMonth(now: Date): BillingMonth {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return { key: start.toISOString().slice(0, 7), start, end };
}
