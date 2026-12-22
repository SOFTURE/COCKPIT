// Reads the alert rules of a project's Grafana folder for its Monitoring tab (MON-3) with the token the health read
// uses: the rules API for every rule's state (src/adapters/observability/grafana-rules.ts), then Grafana's state history
// API for each rule's last changes, in parallel. A rule whose history Grafana refuses keeps its state without history.
// Failures of the rules read carry a code only (NFR-6).
import { requestJson } from "@softure-ai/core";
import { z } from "zod";
import { getGrafanaRuleStates, type GrafanaRuleState, type GrafanaSource } from "../adapters/observability/grafana-rules.ts";
import { ALERT_HISTORY_DAYS, ALERT_HISTORY_LIMIT, ALERT_STATES, type AlertRuleRow, type AlertState, type AlertStateChange, type AlertStatesFailure } from "./alert-states.ts";

const DAY_MS = 86_400_000;

/** Grafana names an instance's state with an optional reason: `Normal (NoData)`, `Alerting (Error)`. */
const STATE_PATTERN = /^([A-Za-z]+)(?:\s*\(\s*([A-Za-z]+)\s*\))?$/;

const historyFrameSchema = z.looseObject({
  schema: z.looseObject({ fields: z.array(z.looseObject({ name: z.string() })) }),
  data: z.looseObject({ values: z.array(z.array(z.unknown())) }),
});

const historyLineSchema = z.looseObject({ previous: z.string(), current: z.string() });

export type AlertStatesRead = { readonly ok: true; readonly rules: readonly AlertRuleRow[] } | { readonly ok: false; readonly kind: AlertStatesFailure };

/** A state as Grafana names it (rule state, health or instance state), or null when it names none of ours. */
export function toAlertState(name: string): AlertState | null {
  const match = STATE_PATTERN.exec(name.trim());
  if (match === null) {
    return null;
  }
  const base = (match[1] ?? "").toLowerCase();
  const reason = (match[2] ?? "").toLowerCase();
  if (base === "alerting" || base === "firing" || base === "recovering") {
    return "firing";
  }
  if (base === "pending") {
    return "pending";
  }
  if (base === "error" || reason === "error") {
    return "error";
  }
  if (base === "nodata" || reason === "nodata") {
    return "no_data";
  }
  return base === "normal" || base === "inactive" || base === "ok" ? "normal" : null;
}

function getSeverity(state: AlertState): number {
  return ALERT_STATES.indexOf(state);
}

/** The most severe state of the rule, its health and its instances; normal when none says otherwise. */
export function getRuleState(rule: GrafanaRuleState): AlertState {
  const states = [rule.state, rule.health ?? "", ...rule.instances.map((instance) => instance.state)]
    .map(toAlertState)
    .filter((state): state is AlertState => state !== null);
  return states.reduce<AlertState>((worst, state) => (getSeverity(state) < getSeverity(worst) ? state : worst), "normal");
}

/** An ISO time as epoch milliseconds, or null for a missing one or Grafana's zero time (year 1). */
function toTime(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const at = Date.parse(value);
  return Number.isNaN(at) || at < Date.UTC(2000, 0, 1) ? null : at;
}

/**
 * Since when the rule is in `state`: the earliest instance in that state, else the rule's own `activeAt`, else the
 * newest change into that state; null when nothing says.
 */
export function getRuleSince(rule: GrafanaRuleState, state: AlertState, history: readonly AlertStateChange[] | null): number | null {
  const instances = rule.instances
    .filter((instance) => toAlertState(instance.state) === state)
    .map((instance) => toTime(instance.activeAt))
    .filter((at): at is number => at !== null);
  if (instances.length > 0) {
    return instances.reduce((earliest, at) => Math.min(earliest, at));
  }
  const ruleActiveAt = toTime(rule.activeAt);
  if (ruleActiveAt !== null && state !== "normal") {
    return ruleActiveAt;
  }
  return history?.find((change) => change.to === state)?.at ?? null;
}

/** `GET /api/v1/rules/history` for one rule over the last ALERT_HISTORY_DAYS days (seconds, as Grafana takes them). */
export function getRuleHistoryUrl(grafanaUrl: string, ruleUid: string, now: Date): string {
  const root = grafanaUrl.replace(/\/+$/, "");
  const to = Math.floor(now.getTime() / 1000);
  const from = to - ALERT_HISTORY_DAYS * (DAY_MS / 1000);
  const query = new URLSearchParams({ ruleUID: ruleUid, from: String(from), to: String(to), limit: String(ALERT_HISTORY_LIMIT) });
  return `${root}/api/v1/rules/history?${query.toString()}`;
}

function parseLine(value: unknown): z.infer<typeof historyLineSchema> | null {
  let line = value;
  if (typeof value === "string") {
    try {
      line = JSON.parse(value) as unknown;
    } catch {
      // A line that is not JSON names no state change: it is left out.
      return null;
    }
  }
  const parsed = historyLineSchema.safeParse(line);
  return parsed.success ? parsed.data : null;
}

/**
 * The state changes of a history frame, newest first, at most ALERT_HISTORY_LIMIT; a change that keeps the state (only
 * its reason moved, or a state we do not name) is left out. Null when the frame has no `time` or `line` field.
 */
export function getHistoryChanges(frame: unknown): AlertStateChange[] | null {
  const parsed = historyFrameSchema.safeParse(frame);
  if (!parsed.success) {
    return null;
  }
  const names = parsed.data.schema.fields.map((field) => field.name);
  const times = parsed.data.data.values[names.indexOf("time")];
  const lines = parsed.data.data.values[names.indexOf("line")];
  if (times === undefined || lines === undefined) {
    return null;
  }
  const changes: AlertStateChange[] = [];
  times.forEach((time, index) => {
    const line = parseLine(lines[index]);
    const from = line === null ? null : toAlertState(line.previous);
    const to = line === null ? null : toAlertState(line.current);
    if (typeof time === "number" && from !== null && to !== null && from !== to) {
      changes.push({ at: time, from, to });
    }
  });
  return changes.sort((left, right) => right.at - left.at).slice(0, ALERT_HISTORY_LIMIT);
}

/** One rule's last state changes, or null when Grafana refused or failed the read. */
export async function getRuleHistory(source: GrafanaSource, ruleUid: string, now: Date): Promise<AlertStateChange[] | null> {
  const result = await requestJson({
    url: getRuleHistoryUrl(source.url, ruleUid, now),
    headers: { Accept: "application/json", Authorization: `Bearer ${source.token}` },
    schema: z.unknown(),
    fetch: source.fetch,
  });
  return result.ok ? getHistoryChanges(result.value) : null;
}

/** Rows most severe first, then by title. */
export function sortAlertRows(rows: readonly AlertRuleRow[]): AlertRuleRow[] {
  return [...rows].sort((left, right) => getSeverity(left.state) - getSeverity(right.state) || left.title.localeCompare(right.title));
}

export interface ReadAlertStatesOptions {
  readonly source: GrafanaSource;
  readonly folderUid: string;
  readonly now: Date;
}

/** Every rule of the folder with its state, since when and history; Grafana before 11.4 ignores the folder filter. */
export async function readAlertStates({ source, folderUid, now }: ReadAlertStatesOptions): Promise<AlertStatesRead> {
  const read = await getGrafanaRuleStates(source, folderUid);
  if (!read.ok) {
    return read;
  }
  const own = read.rules.filter((rule) => rule.folderUid === folderUid);
  const rows = await Promise.all(
    own.map(async (rule): Promise<AlertRuleRow> => {
      const history = rule.uid === null ? null : await getRuleHistory(source, rule.uid, now);
      const state = getRuleState(rule);
      return { id: rule.uid ?? rule.title, title: rule.title, state, since: getRuleSince(rule, state, history), history };
    }),
  );
  return { ok: true, rules: sortAlertRows(rows) };
}
