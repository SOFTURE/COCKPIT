// A fictional project's Grafana rules file (as `softure-observability grafana apply` reads it) and Grafana's
// answer listing the rule states, for the observability adapter's tests and the e2e's fake backend.

export interface FixtureRule {
  readonly uid: string;
  readonly title: string;
}

export function createRulesFile(folderUid: string, rules: readonly FixtureRule[]) {
  return {
    folder: { uid: folderUid, title: `${folderUid} alerts` },
    receiver: "owner-mail",
    group: folderUid,
    rules: rules.map((rule) => ({
      uid: rule.uid,
      title: rule.title,
      condition: "A",
      data: [{ refId: "A", datasourceUid: "example-prom", model: { expr: "up" } }],
    })),
  };
}

export interface FixtureRuleState extends FixtureRule {
  readonly state: string;
  readonly folderUid: string;
}

/** `GET /api/prometheus/grafana/api/v1/rules` as Grafana 11.4+ answers it (group and rule folder uids). */
export function createRuleStatesAnswer(rules: readonly FixtureRuleState[]) {
  const folders = [...new Set(rules.map((rule) => rule.folderUid))];
  return {
    status: "success",
    data: {
      groups: folders.map((folderUid) => ({
        name: folderUid,
        file: `${folderUid} alerts`,
        folderUid,
        rules: rules
          .filter((rule) => rule.folderUid === folderUid)
          .map((rule) => ({ uid: rule.uid, name: rule.title, state: rule.state, health: "ok", folderUid, type: "alerting" })),
      })),
    },
  };
}

/**
 * `POST /api/ds/query` as Grafana answers an instant Loki count (GH-4): one frame with the time and the value column,
 * or no frame when no record matched (`count` null).
 */
export function createLogCountAnswer(count: number | null, refId = "A") {
  const frames =
    count === null
      ? []
      : [
          {
            schema: { refId, fields: [{ name: "Time", type: "time" }, { name: "Value", type: "number" }] },
            data: { values: [[1764633600000], [count]] },
          },
        ];
  return { results: { [refId]: { status: 200, frames } } };
}

/**
 * `POST /api/ds/query` as Grafana answers the Monitoring chart's hourly range query (MON-1): per refId one frame with
 * the hour times and their counts, only the hours that had records (Grafana leaves the others out), or no frame.
 */
export function createLogSeriesAnswer(levels: Readonly<Record<"error" | "warn", readonly (readonly [at: number, count: number])[]>>) {
  const toResult = (refId: string, points: readonly (readonly [number, number])[]) => ({
    status: 200,
    frames:
      points.length === 0
        ? []
        : [
            {
              schema: { refId, fields: [{ name: "Time", type: "time" }, { name: "Value", type: "number" }] },
              data: { values: [points.map(([at]) => at), points.map(([, count]) => count)] },
            },
          ],
  });
  return { results: { error: toResult("error", levels.error), warn: toResult("warn", levels.warn) } };
}

/** One log line of a fictional project, as the Monitoring tab's lines query reads it (MON-2). */
export interface FixtureLogLine {
  readonly at: number;
  readonly severity: string;
  readonly message: string;
  readonly service?: string;
  readonly id?: string;
}

/**
 * `POST /api/ds/query` as Grafana answers the Monitoring tab's log lines query (MON-2): per stream one legacy log frame
 * (`labels`, `Time`, `Line`, `tsNs`, `labelTypes`, `id`, as measured on Grafana Cloud), its columns aligned with the
 * fields, or no frame when nothing matched.
 */
export function createLogLinesAnswer(streams: readonly (readonly FixtureLogLine[])[], refId = "lines") {
  const frames = streams
    .filter((lines) => lines.length > 0)
    .map((lines) => ({
      schema: {
        refId,
        meta: { custom: { frameType: "LabeledTimeValues" } },
        fields: [
          { name: "labels", type: "other" },
          { name: "Time", type: "time" },
          { name: "Line", type: "string" },
          { name: "tsNs", type: "string" },
          { name: "labelTypes", type: "other" },
          { name: "id", type: "string" },
        ],
      },
      data: {
        values: [
          lines.map((line) => ({ service_namespace: "alpha-alerts", severity_text: line.severity, ...(line.service === undefined ? {} : { service_name: line.service }) })),
          lines.map((line) => line.at),
          lines.map((line) => line.message),
          lines.map((line) => `${String(line.at)}000000`),
          lines.map(() => ({ severity_text: "S", service_name: "I" })),
          lines.map((line) => line.id ?? `${String(line.at)}000000_${line.severity}`),
        ],
      },
    }));
  return { results: { [refId]: { status: 200, frames } } };
}
