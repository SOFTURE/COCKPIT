// Asking a broken project to repair itself (RP-2): one press on its Error tab becomes exactly one labelled issue in that
// project (the same single write as an answer or a promotion, NFR-7), then its routines are fired as after any new
// cockpit issue (CT-10). Before creating, COCKPIT looks for an open issue with a repair marker and returns it, so a
// second press finds the first; a closed one means the project acted, and a new press is a new request.
import { err, ok, type Result } from "@softure-ai/core";
import type { ForgeClient, ForgeIssue, ForgeReadFailure } from "../forge/client.ts";
import { hasIssueLabel } from "../forge/issue-label.ts";
import { serializeIssueWrite, toIssueWriteFailure, type IssueWriteFailure } from "../forge/issue-write.ts";
import { formatRepairIssue } from "../forge/issues.ts";
import { wakeAfterIssue, type WakeDependencies, type WakeSummary } from "../routines/wake-issue.ts";
import type { ErrorReason } from "./error-reasons.ts";
import { parseRepairMarker } from "./repair-marker.ts";

export type RepairErrorCode = "repair.forge_not_configured" | "repair.not_broken" | "repair.label_missing" | `repair.${IssueWriteFailure}`;

/** A project's open repair issue, as the Error tab links it. */
export interface OpenRepair {
  readonly number: number;
  readonly url: string;
  readonly title: string;
}

export interface Repair extends OpenRepair {
  /** True when an open repair issue already existed and nothing new was created. */
  readonly alreadyAsked: boolean;
}

export interface RepairDependencies {
  readonly client: ForgeClient | null;
  /** Called only once a new issue exists, so a repeat never builds them; null where routines cannot be fired. */
  readonly getWake: () => Promise<WakeDependencies | null>;
}

export interface RepairRequest {
  /** The watched repository, its key and `owner/name`. */
  readonly repository: { readonly key: string; readonly fullName: string };
  /** The project's broken reasons now, with their evidence; empty when it is not broken. */
  readonly reasons: readonly ErrorReason[];
  /** The requester as people read it, named in the issue (FR-16). */
  readonly requestedByName: string;
}

export interface RepairedAndWoken {
  readonly repair: Repair;
  /** The fires of the new issue; null when it was asked already, or no routine could be fired. */
  readonly wake: WakeSummary | null;
}

function toRepairError(failure: ForgeReadFailure): RepairErrorCode {
  return `repair.${toIssueWriteFailure(failure)}`;
}

/** The project's open repair issue, newest first as the forge lists them; null when there is none. */
export function findOpenRepair(issues: readonly ForgeIssue[]): OpenRepair | null {
  const issue = issues.find((candidate) => candidate.state === "open" && parseRepairMarker(candidate.body) !== null);
  return issue === undefined ? null : { number: issue.number, url: issue.url, title: issue.title };
}

async function findOpen(client: ForgeClient, owner: string, name: string): Promise<Result<OpenRepair | null, RepairErrorCode>> {
  const issues = await client.listCockpitIssues(owner, name);
  return issues.ok ? ok(findOpenRepair(issues.value)) : err(toRepairError(issues));
}

export async function fileRepairIssue(client: ForgeClient | null, request: RepairRequest): Promise<Result<Repair, RepairErrorCode>> {
  if (client === null) {
    return err("repair.forge_not_configured");
  }
  if (request.reasons.length === 0) {
    return err("repair.not_broken");
  }
  const { fullName } = request.repository;
  const [owner = "", name = ""] = fullName.split("/");
  return serializeIssueWrite(`${fullName}|repair`, async () => {
    const existing = await findOpen(client, owner, name);
    if (!existing.ok) {
      return existing;
    }
    if (existing.value !== null) {
      return ok({ ...existing.value, alreadyAsked: true });
    }
    const label = await hasIssueLabel(client, owner, name);
    if (!label.ok) {
      return err(toRepairError(label));
    }
    if (!label.value) {
      // FR-5: never an unlabelled issue.
      return err("repair.label_missing");
    }
    const issue = formatRepairIssue({ reasons: request.reasons, requestedBy: request.requestedByName });
    const created = await client.createIssue(owner, name, issue);
    if (created.ok) {
      return ok({ number: created.value.number, url: created.value.url, title: issue.title, alreadyAsked: false });
    }
    if (created.kind === "unavailable" || created.kind === "invalid_answer") {
      // The forge may have created the issue and lost its answer: adopt it rather than invite a second one.
      const adopted = await findOpen(client, owner, name);
      if (adopted.ok && adopted.value !== null) {
        return ok({ ...adopted.value, alreadyAsked: false });
      }
    }
    return err(toRepairError(created));
  });
}

/** Files the repair issue, then fires the project's routines for it; an issue that already existed fires nothing. */
export async function repairAndWake(deps: RepairDependencies, request: RepairRequest): Promise<Result<RepairedAndWoken, RepairErrorCode>> {
  const result = await fileRepairIssue(deps.client, request);
  if (!result.ok) {
    return result;
  }
  const repair = result.value;
  // The issue exists first; its fires show on the project's Routines tab with a Retry (CT-10).
  const wake = repair.alreadyAsked
    ? null
    : await wakeAfterIssue(await deps.getWake(), {
        repositoryKey: request.repository.key,
        fullName: request.repository.fullName,
        number: repair.number,
        url: repair.url,
        title: repair.title,
      });
  return ok({ repair, wake });
}
