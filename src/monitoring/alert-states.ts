// The Monitoring tab's alert rules (MON-3): every rule of the project's Grafana folder with its state, since when, and
// its last state changes, as the alerts route answers them to the browser. Only titles, states, times, a link and codes
// cross the network: never Grafana's token or its raw answer (NFR-6).
import { z } from "zod";

/** The states a rule is shown in, most severe first: the order of the list. */
export const ALERT_STATES = ["firing", "error", "pending", "no_data", "normal"] as const;

export type AlertState = (typeof ALERT_STATES)[number];

/** How many state changes a rule shows at most, and over how many days back. */
export const ALERT_HISTORY_LIMIT = 10;
export const ALERT_HISTORY_DAYS = 30;

export const ALERT_STATES_FAILURES = ["refused", "unavailable", "invalid_answer"] as const;

export type AlertStatesFailure = (typeof ALERT_STATES_FAILURES)[number];

const changeSchema = z.object({
  /** When the change happened, epoch milliseconds. */
  at: z.number().int(),
  from: z.enum(ALERT_STATES),
  to: z.enum(ALERT_STATES),
});

export type AlertStateChange = z.infer<typeof changeSchema>;

const ruleSchema = z.object({
  /** Grafana's uid of the rule (its title when Grafana answers none), unique within the answer. */
  id: z.string(),
  title: z.string(),
  state: z.enum(ALERT_STATES),
  /** Since when the rule is in its state, epoch milliseconds, or null when Grafana does not say. */
  since: z.number().int().nullable(),
  /** The last state changes, newest first, or null when Grafana refused the rule's history. */
  history: z.array(changeSchema).max(ALERT_HISTORY_LIMIT).nullable(),
});

export type AlertRuleRow = z.infer<typeof ruleSchema>;

/** The route's answer: the rules and the folder's alert list, a failure code, or no folder to read. */
export const alertStatesAnswerSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("rules"),
    /** When the server read Grafana, epoch milliseconds. */
    readAt: z.number().int(),
    /** The folder's alert list in Grafana. */
    alertsUrl: z.url(),
    rules: z.array(ruleSchema),
  }),
  z.object({ kind: z.literal("failed"), reason: z.enum(ALERT_STATES_FAILURES) }),
  z.object({ kind: z.literal("no_folder") }),
]);

export type AlertStatesAnswer = z.infer<typeof alertStatesAnswerSchema>;
