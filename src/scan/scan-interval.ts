// How often the scan runs (FR-3): `SCAN_INTERVAL_MINUTES`, 30 by default, 15 to 60 allowed, or `off` for no regular
// scan (the e2e servers use it, so no scan starts in the middle of a test that did not ask for one). A wrong value stops
// the app at start instead of scanning at an interval nobody chose.
export const DEFAULT_SCAN_INTERVAL_MINUTES = 30;
export const MIN_SCAN_INTERVAL_MINUTES = 15;
export const MAX_SCAN_INTERVAL_MINUTES = 60;
/** The value that switches the regular scan off. */
export const SCAN_SCHEDULE_OFF = "off";
/**
 * The scan's schedule when it is off. Scan now needs a schedule to run (@softure-ai/jobs `runScheduleNow`), and the job
 * scheduler has no schedule without periods yet (SOFTURE/AI#1642), so `off` takes its longest period: one run when the
 * worker starts (on a fresh database: nothing to read) and one at each week's start, Thursday 00:00 UTC.
 */
export const OFF_SCHEDULE_EVERY = "7d";

/** The scan's period in minutes, or `null` when the regular scan is off. */
export function getScanIntervalMinutes(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") {
    return DEFAULT_SCAN_INTERVAL_MINUTES;
  }
  if (value.trim() === SCAN_SCHEDULE_OFF) {
    return null;
  }
  const minutes = Number(value);
  if (!Number.isInteger(minutes) || minutes < MIN_SCAN_INTERVAL_MINUTES || minutes > MAX_SCAN_INTERVAL_MINUTES) {
    throw new Error(
      `getScanIntervalMinutes: SCAN_INTERVAL_MINUTES must be a whole number from ${String(MIN_SCAN_INTERVAL_MINUTES)} to ${String(MAX_SCAN_INTERVAL_MINUTES)}, or ${SCAN_SCHEDULE_OFF}`,
    );
  }
  return minutes;
}

/** The scan queue's schedule period for @softure-ai/jobs: `<n>m`, or the weekly period when the regular scan is off. */
export function getScanScheduleEvery(value: string | undefined): string {
  const minutes = getScanIntervalMinutes(value);
  return minutes === null ? OFF_SCHEDULE_EVERY : `${String(minutes)}m`;
}
