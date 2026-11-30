// Why a project is broken, one entry per reason with its evidence (RP-1), for the project page's Error tab. The reasons
// are the overview row's own (`buildOverview` → `getProjectStatus`), so the page and the projects list never disagree.
import type { OverviewDoctor, OverviewRow, OverviewRun } from "../overview/build-overview.ts";
import type { BrokenReason } from "../status/project-status.ts";
import type { ProjectPageFailure } from "./build-project-page.ts";

type FailedRun = Extract<OverviewRun, { readonly kind: "run" }>;
type FailingDoctor = Extract<OverviewDoctor, { readonly kind: "failing" }>;

export type ErrorReason =
  /** `failure` is null when the read succeeded but the stored state no longer matches the contract. */
  | { readonly reason: "state_unreadable"; readonly failure: ProjectPageFailure | null }
  | { readonly reason: "ci_failed"; readonly run: FailedRun }
  | { readonly reason: "doctor_failing"; readonly doctor: FailingDoctor }
  | { readonly reason: "unhealthy"; readonly firing: readonly string[] };

export type ErrorReasonRow = Pick<OverviewRow, "brokenReasons" | "ci" | "doctor" | "health">;

function toErrorReason(reason: BrokenReason, row: ErrorReasonRow, failure: ProjectPageFailure | null): ErrorReason | null {
  switch (reason) {
    case "state_unreadable":
      return { reason, failure };
    case "ci_failed":
      return row.ci.kind === "run" ? { reason, run: row.ci } : null;
    case "doctor_failing":
      return row.doctor.kind === "failing" ? { reason, doctor: row.doctor } : null;
    case "unhealthy":
      return row.health.kind === "unhealthy" ? { reason, firing: row.health.firing } : null;
  }
}

/** The row's broken reasons in their order, each with the evidence the row holds for it. */
export function buildErrorReasons(row: ErrorReasonRow, failure: ProjectPageFailure | null): readonly ErrorReason[] {
  return row.brokenReasons.map((reason) => toErrorReason(reason, row, failure)).filter((entry): entry is ErrorReason => entry !== null);
}
