// The labels under the Monitoring chart (MON-1): hours in the app's time zone, which @softure-ai/charts' calendar ticks
// (days, months, years) do not offer. 24 hours are labelled every 6 hours ("06:00"), 7 days at each local midnight
// ("2 Dec"). Pure: the chart, its readout and the tests share it.
import type { MonitoringWindow } from "./log-series.ts";

const HOURS_BETWEEN_LABELS: Readonly<Record<MonitoringWindow, number>> = { "24h": 6, "7d": 24 };

/** The local hour (0–23) of an instant in a time zone. */
function getLocalHour(at: number, timeZone: string): number {
  const hour = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone }).format(at);
  return Number(hour);
}

/** The points to label: a whole 6th hour in the 24-hour window, a midnight in the 7-day one. */
export function pickHourTicks(points: readonly number[], window: MonitoringWindow, timeZone: string): number[] {
  const every = HOURS_BETWEEN_LABELS[window];
  return points.filter((at) => getLocalHour(at, timeZone) % every === 0);
}

/** A label's text: the hour ("06:00") in the 24-hour window, the day ("2 Dec") in the 7-day one. */
export function createHourTickFormatter(window: MonitoringWindow, locale: string, timeZone: string): (at: number) => string {
  const format =
    window === "24h"
      ? new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone })
      : new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone });
  return (at) => format.format(at);
}

/** The hour a point covers, for the readout and the table: "2 Dec, 13:00–14:00" (the point is the hour's end). */
export function createHourRangeFormatter(locale: string, timeZone: string): (at: number) => string {
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone });
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone });
  return (at) => `${day.format(at - 3_600_000)}, ${time.format(at - 3_600_000)}–${time.format(at)}`;
}
