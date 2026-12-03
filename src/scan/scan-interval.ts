// How often the scan runs (FR-3): `SCAN_INTERVAL_MINUTES`, 30 by default, 15 to 60 allowed, or `off` for no scheduled
// scan (only Scan now scans; the e2e servers use it so no scan starts that no test asked for). A wrong value stops the
// app at start instead of scanning at an interval nobody chose.
export const DEFAULT_SCAN_INTERVAL_MINUTES = 30;
export const MIN_SCAN_INTERVAL_MINUTES = 15;
export const MAX_SCAN_INTERVAL_MINUTES = 60;
/** The value that switches the scheduled scan off. */
export const SCAN_SCHEDULE_OFF = "off";

/** The scan's period in minutes, or `null` when the scheduled scan is off. */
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
