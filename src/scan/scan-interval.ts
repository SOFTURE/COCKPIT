// How often the scan runs (FR-3): `SCAN_INTERVAL_MINUTES`, 30 by default, 15 to 60 allowed, or `off` for no regular
// scan (the e2e servers use it, so no scan starts in the middle of a test that did not ask for one). A wrong value stops
// the app at start instead of scanning at an interval nobody chose.
export const DEFAULT_SCAN_INTERVAL_MINUTES = 30;
export const MIN_SCAN_INTERVAL_MINUTES = 15;
export const MAX_SCAN_INTERVAL_MINUTES = 60;
/** The value that switches the regular scan off. */
export const SCAN_SCHEDULE_OFF = "off";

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

/** The scan queue's schedule as @softure-ai/jobs takes it: a period, or on demand only. */
export type ScanSchedule = { readonly every: string } | { readonly manual: true };

/**
 * The scan queue's schedule for @softure-ai/jobs: every `<n>` minutes, or, when the regular scan is off, a schedule that
 * runs only on demand. Scan now needs a schedule to run (`runScheduleNow`); an on-demand one never runs by itself, not
 * even when a worker starts.
 */
export function getScanSchedule(value: string | undefined): ScanSchedule {
  const minutes = getScanIntervalMinutes(value);
  return minutes === null ? { manual: true } : { every: `${String(minutes)}m` };
}

/** The interval the scan status shows, in minutes: none without a schedule or for one that runs only on demand. */
export function getScheduleIntervalMinutes(schedule: { readonly everySeconds: number | null } | null): number | null {
  if (schedule === null || schedule.everySeconds === null) return null;
  return Math.round(schedule.everySeconds / 60);
}
