// What a project's stored logs read shows (GH-4): nothing (no logs source), the count with its link, or unknown with
// the reason the query failed.
import type { StoredAdapterRead } from "../../../modules/adapters/reads.ts";
import { LOG_ERRORS_UNKNOWN_REASONS, LOGS_ADAPTER_ID, logErrorsSchema, type LogErrors, type LogErrorsUnknownReason } from "./log-errors.ts";

export type LogErrorsView =
  | { readonly kind: "none" }
  | ({ readonly kind: "counted" } & LogErrors)
  | { readonly kind: "unknown"; readonly reason: LogErrorsUnknownReason | "other" };

export const NO_LOG_ERRORS: LogErrorsView = { kind: "none" };

function toReason(reason: string): LogErrorsUnknownReason | "other" {
  return (LOG_ERRORS_UNKNOWN_REASONS as readonly string[]).includes(reason) ? (reason as LogErrorsUnknownReason) : "other";
}

/** The log errors view of one project, from every stored adapter read (the logs one, if any). */
export function getLogErrorsView(reads: readonly StoredAdapterRead[], key: string): LogErrorsView {
  const read = reads.find((candidate) => candidate.key === key && candidate.adapter === LOGS_ADAPTER_ID);
  if (read === undefined || read.status === "absent") {
    return NO_LOG_ERRORS;
  }
  if (read.status === "unknown") {
    return { kind: "unknown", reason: toReason(read.reason) };
  }
  // The stored value was valid when written; it is read defensively all the same.
  const value = logErrorsSchema.safeParse(read.value);
  return value.success ? { kind: "counted", ...value.data } : { kind: "unknown", reason: "other" };
}
