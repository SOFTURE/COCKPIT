// After how many days a release with unreleased changes is due (RF-2): `RELEASE_DUE_DAYS`, 7 by default, 1 to 365
// allowed, one value for every project. A wrong value stops the app at start instead of flagging at an age nobody chose.
export const DEFAULT_RELEASE_DUE_DAYS = 7;
export const MIN_RELEASE_DUE_DAYS = 1;
export const MAX_RELEASE_DUE_DAYS = 365;

export function getReleaseDueDays(value: string | undefined): number {
  if (value === undefined || value.trim() === "") {
    return DEFAULT_RELEASE_DUE_DAYS;
  }
  const days = Number(value);
  if (!Number.isInteger(days) || days < MIN_RELEASE_DUE_DAYS || days > MAX_RELEASE_DUE_DAYS) {
    throw new Error(`getReleaseDueDays: RELEASE_DUE_DAYS must be a whole number from ${String(MIN_RELEASE_DUE_DAYS)} to ${String(MAX_RELEASE_DUE_DAYS)}`);
  }
  return days;
}
