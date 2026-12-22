// A broadcast (CV-1): one message from COCKPIT becomes exactly one cockpit issue in every chosen project. It is the
// same write as an answer (NFR-7) and needs no other token scope (NFR-5). Each project's send is claimed in the
// database first, and before any creation COCKPIT looks for an issue that already carries the broadcast's marker, so
// a resubmitted form, a retry, a lost answer or a request that died never leaves a second issue. A workflow broadcast
// (WD-1) claims each send the same way and dispatches the picked workflow instead (`dispatch-workflow.ts`): no issue,
// no routine fire, and a dispatch whose answer was lost is never repeated without the owner's Retry.
import { err, ok, type Clock, type Result } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import type { Queryable } from "@softure-ai/db";
import {
  claimSend,
  findBroadcast,
  findSends,
  markSendFailed,
  markSendSent,
  saveBroadcast,
  takeOverSend,
  type BroadcastOrigin,
  type BroadcastWorkflow,
  type StoredBroadcast,
  type StoredSend,
} from "../../modules/projects/broadcasts.ts";
import { findRepositories } from "../../modules/projects/queries.ts";
import type { ForgeClient, ForgeRead, ForgeReadFailure } from "../forge/client.ts";
import { hasIssueLabel } from "../forge/issue-label.ts";
import { formatBroadcastIssue } from "../forge/issues.ts";
import { MAX_BODY_LENGTH, MAX_TITLE_LENGTH } from "./broadcast-limits.ts";
import { canRetryBroadcastSend, type BroadcastRetryActor } from "./broadcast-retry-access.ts";
import { parseBroadcastMarker } from "./broadcast-marker.ts";
import { dispatchHeldSend } from "./dispatch-workflow.ts";
import { MAX_WORKFLOW_INPUTS } from "./workflow-inputs.ts";
import { isWorkflowPath } from "../forge/workflows.ts";
import { wakeAfterIssue, type WakeDependencies } from "../routines/wake-issue.ts";
import { toLineFeeds } from "../form-text.ts";

/** A send still `creating` after this long belongs to a request that died; the next send or retry takes it over. */
export const STALE_SEND_MS = 10 * 60_000;
/** How many projects one broadcast sends to at once: a 13-project send takes seconds, well under the forge's limits. */
export const SEND_CONCURRENCY = 4;

export { MAX_BODY_LENGTH, MAX_TITLE_LENGTH };

export type BroadcastErrorCode =
  | "broadcast.storage_failed"
  | "broadcast.forge_not_configured"
  | "broadcast.title_missing"
  | "broadcast.title_too_long"
  | "broadcast.body_missing"
  | "broadcast.body_too_long"
  | "broadcast.no_projects"
  | "broadcast.project_not_watched"
  | "broadcast.not_found"
  | "broadcast.send_not_found"
  | "broadcast.send_already_sent"
  | "broadcast.retry_not_allowed"
  | "broadcast.retry_not_watched"
  | "broadcast.workflow_invalid"
  | "broadcast.inputs_invalid"
  | "broadcast.inputs_too_many"
  | "broadcast.workflow_admin_only"
  | "broadcast.id_taken";

/**
 * Why one project's send failed; the page names each and offers a retry. `workflow_rejected` is a dispatch the forge
 * turned down (422: inputs, or a workflow without `workflow_dispatch`); `dispatch_unknown` a dispatch whose answer
 * never came, which may have run (WD-1).
 */
export type SendFailure =
  | "label_missing"
  | "forge_refused"
  | "forge_unauthorized"
  | "forge_rate_limited"
  | "forge_unavailable"
  | "workflow_rejected"
  | "dispatch_unknown";

/** Every send failure this version knows; a stored reason outside it reads as the forge not answering. */
export const SEND_FAILURES: readonly SendFailure[] = [
  "label_missing",
  "forge_refused",
  "forge_unauthorized",
  "forge_rate_limited",
  "forge_unavailable",
  "workflow_rejected",
  "dispatch_unknown",
];

/** What a broadcast carries: a message for an issue broadcast, or a workflow to dispatch (WD-1). */
export type BroadcastContent =
  | { readonly kind?: "issue"; readonly body: string }
  | { readonly kind: "workflow"; readonly workflow: BroadcastWorkflow };

interface SendBroadcastFields {
  readonly db: Queryable;
  readonly client: ForgeClient | null;
  readonly clock: Clock;
  /** Made when the form was shown: a resubmitted form is the same broadcast. */
  readonly id: string;
  readonly title: string;
  readonly repositoryKeys: readonly string[];
  readonly sentBy: string;
  /** The sender as people read it (display name or email), named in each issue (FR-16). */
  readonly sentByName: string;
  /** How the broadcast was ordered (CT-40): every caller names it. */
  readonly origin: BroadcastOrigin;
  /** The MCP client's name; null for the panel and for a client COCKPIT cannot name. An empty name is stored as null. */
  readonly originClient: string | null;
  /** Fires each project's routines once its issue exists (CT-10); null or left out fires nothing. */
  readonly wake: WakeDependencies | null;
  /**
   * Whether the sender holds the admin role. Only an admin runs a workflow (#318): it is the one write besides cockpit
   * issues that COCKPIT makes toward a project, release and deploy workflows included. Left out reads as not an admin.
   */
  readonly isSenderAdmin?: boolean | undefined;
}

export type SendBroadcastInput = SendBroadcastFields & BroadcastContent;

export interface RetrySendInput {
  readonly db: Queryable;
  readonly client: ForgeClient | null;
  readonly clock: Clock;
  readonly broadcastId: string;
  readonly repositoryKey: string;
  /** The member asking; only the broadcast's sender or an admin retries (#319). */
  readonly actor: BroadcastRetryActor;
  readonly wake: WakeDependencies | null;
}

export interface Project {
  readonly key: string;
  readonly fullName: string;
  /** The branch a dispatch runs on. */
  readonly defaultBranch: string;
}

export type SendOutcome = "sent" | "dispatched" | "failed" | "in_progress";

export function toSendFailure(failure: ForgeReadFailure): SendFailure {
  switch (failure.kind) {
    case "not_found":
    case "refused":
      // A repository the token no longer reaches answers like a missing one.
      return "forge_refused";
    case "unauthorized":
      return "forge_unauthorized";
    case "rate_limited":
      return "forge_rate_limited";
    case "invalid_answer":
    case "unavailable":
      return "forge_unavailable";
  }
}

function checkTitle(title: string): BroadcastErrorCode | null {
  if (title === "") {
    return "broadcast.title_missing";
  }
  return title.length > MAX_TITLE_LENGTH ? "broadcast.title_too_long" : null;
}

function checkText(title: string, body: string): BroadcastErrorCode | null {
  const invalidTitle = checkTitle(title);
  if (invalidTitle !== null) {
    return invalidTitle;
  }
  if (body === "") {
    return "broadcast.body_missing";
  }
  return body.length > MAX_BODY_LENGTH ? "broadcast.body_too_long" : null;
}

/** The issue in the project that already carries this broadcast's marker (null: none), or why the forge did not say. */
async function findMarkedIssue(client: ForgeClient, project: Project, broadcastId: string): Promise<ForgeRead<{ number: number; url: string; title: string } | null>> {
  const [owner = "", name = ""] = project.fullName.split("/");
  const issues = await client.listCockpitIssues(owner, name);
  if (!issues.ok) {
    return issues;
  }
  const issue = issues.value.find((candidate) => parseBroadcastMarker(candidate.body)?.id === broadcastId);
  return { ok: true, value: issue === undefined ? null : { number: issue.number, url: issue.url, title: issue.title } };
}

/** A held send: claimed new, or taken over from the state it was read in (`previous`). */
export interface HeldSend {
  readonly id: number;
  readonly previous: StoredSend | null;
}

/**
 * Claims the project's send, or takes over a failed or stale one; an outcome when it is done or another request holds
 * it. `keepUnknownDispatch` leaves a dispatch that may have run alone (a resubmitted form); only a Retry takes it over.
 */
async function holdSend(
  db: Queryable,
  clock: Clock,
  broadcastId: string,
  project: Project,
  keepUnknownDispatch: boolean,
): Promise<Result<HeldSend | SendOutcome, BroadcastErrorCode>> {
  const now = clock.now();
  const claim = await claimSend(db, { broadcastId, repositoryKey: project.key, fullName: project.fullName, at: now });
  if (!claim.ok) {
    return err("broadcast.storage_failed");
  }
  if (claim.value.kind === "claimed") {
    return ok({ id: claim.value.id, previous: null });
  }
  const existing: StoredSend = claim.value.existing;
  if (existing.status === "sent" || existing.status === "dispatched") {
    return ok(existing.status);
  }
  if (existing.status === "creating" && now.getTime() - existing.updatedAt.getTime() < STALE_SEND_MS) {
    return ok("in_progress");
  }
  if (keepUnknownDispatch && existing.status === "failed" && existing.failure === "dispatch_unknown") {
    return ok("failed");
  }
  const tookOver = await takeOverSend(db, existing, now);
  if (!tookOver.ok) {
    return err("broadcast.storage_failed");
  }
  return ok(tookOver.value ? { id: existing.id, previous: existing } : "in_progress");
}

const logger = createLogger("broadcast");

/** Sends to one project and logs the outcome with the reason of a failure; never the broadcast's text. */
async function sendToProject(
  db: Queryable,
  client: ForgeClient,
  clock: Clock,
  broadcast: StoredBroadcast,
  project: Project,
  wake: WakeDependencies | null,
  isRetry: boolean,
): Promise<Result<SendOutcome, BroadcastErrorCode>> {
  const outcome = await sendToProjectOnce(db, client, clock, broadcast, project, wake, isRetry);
  const fields = { broadcast: broadcast.id, repository: project.fullName };
  if (!outcome.ok) {
    logger.error("broadcast send failed", { ...fields, code: outcome.error });
  } else if (outcome.value !== "failed") {
    logger.info(outcome.value === "in_progress" ? "broadcast send in progress elsewhere" : `broadcast ${outcome.value} to project`, fields);
  }
  return outcome;
}

async function sendToProjectOnce(
  db: Queryable,
  client: ForgeClient,
  clock: Clock,
  broadcast: StoredBroadcast,
  project: Project,
  wake: WakeDependencies | null,
  isRetry: boolean,
): Promise<Result<SendOutcome, BroadcastErrorCode>> {
  const held = await holdSend(db, clock, broadcast.id, project, !isRetry);
  if (!held.ok) {
    return held;
  }
  if (typeof held.value === "string") {
    return ok(held.value);
  }
  if (broadcast.kind === "workflow") {
    return dispatchHeldSend({ db, client, clock, broadcastId: broadcast.id, workflow: broadcast.workflow, project, held: held.value });
  }
  const { id } = held.value;
  const tookOver = held.value.previous !== null;
  const recordSent = async (issue: { number: number; url: string; title: string }): Promise<Result<SendOutcome, BroadcastErrorCode>> => {
    const recorded = await markSendSent(db, id, { number: issue.number, url: issue.url }, clock.now());
    if (!recorded.ok) {
      return err("broadcast.storage_failed");
    }
    // The issue exists and is recorded first; a fire that fails is shown with a Retry, never as the send's failure.
    await wakeAfterIssue(wake, { repositoryKey: project.key, fullName: project.fullName, ...issue });
    return ok("sent");
  };
  const recordFailed = async (failure: SendFailure, answer?: ForgeReadFailure): Promise<Result<SendOutcome, BroadcastErrorCode>> => {
    const token = answer !== undefined && (answer.kind === "refused" || answer.kind === "unauthorized") ? (answer.token ?? null) : null;
    logger.warn("broadcast send failed in the project", { broadcast: broadcast.id, repository: project.fullName, reason: failure, token: token ?? undefined });
    const recorded = await markSendFailed(db, id, { failure, token, at: clock.now() });
    return recorded.ok ? ok("failed") : err("broadcast.storage_failed");
  };

  if (tookOver) {
    // A failed send may have been a lost answer, and a stale one may have died after the forge created the issue.
    const leftBehind = await findMarkedIssue(client, project, broadcast.id);
    if (!leftBehind.ok) {
      // Creating without knowing could leave the project two issues: the send stays failed, for a Retry to look again.
      return recordFailed(toSendFailure(leftBehind), leftBehind);
    }
    if (leftBehind.value !== null) {
      return recordSent(leftBehind.value);
    }
  }

  const [owner = "", name = ""] = project.fullName.split("/");
  const label = await hasIssueLabel(client, owner, name);
  if (!label.ok) {
    return recordFailed(toSendFailure(label), label);
  }
  if (!label.value) {
    // FR-5: never an unlabelled issue.
    return recordFailed("label_missing");
  }
  const issue = formatBroadcastIssue({ id: broadcast.id, title: broadcast.title, body: broadcast.body, sentBy: broadcast.sentByName });
  const created = await client.createIssue(owner, name, issue);
  if (created.ok) {
    return recordSent({ ...created.value, title: issue.title });
  }
  if (created.kind === "unavailable" || created.kind === "invalid_answer") {
    // The forge may have created the issue and lost its answer: adopt it rather than invite a second one.
    const adopted = await findMarkedIssue(client, project, broadcast.id);
    if (adopted.ok && adopted.value !== null) {
      return recordSent(adopted.value);
    }
  }
  return recordFailed(toSendFailure(created), created);
}

async function findProjects(db: Queryable, keys: readonly string[]): Promise<Result<Project[], BroadcastErrorCode>> {
  const repositories = await findRepositories(db);
  if (!repositories.ok) {
    return err("broadcast.storage_failed");
  }
  const projects: Project[] = [];
  for (const key of new Set(keys)) {
    const repository = repositories.value.find((candidate) => candidate.key === key);
    if (repository === undefined) {
      return err("broadcast.project_not_watched");
    }
    projects.push({ key: repository.key, fullName: repository.fullName, defaultBranch: repository.defaultBranch });
  }
  return ok(projects);
}

/** The client's name as stored: only an MCP broadcast names one, and a blank name means none. */
function getOriginClient(input: Pick<SendBroadcastInput, "origin" | "originClient">): string | null {
  const client = input.originClient?.trim() ?? "";
  return input.origin === "mcp" && client !== "" ? client : null;
}

/** The checked content of a new broadcast: a message, or a workflow file with at most MAX_WORKFLOW_INPUTS inputs. */
function getContent(
  input: BroadcastContent,
  title: string,
): Result<{ kind: "issue"; body: string } | { kind: "workflow"; workflow: BroadcastWorkflow }, BroadcastErrorCode> {
  if (input.kind === "workflow") {
    const invalidTitle = checkTitle(title);
    if (invalidTitle !== null) {
      return err(invalidTitle);
    }
    if (!isWorkflowPath(input.workflow.path)) {
      return err("broadcast.workflow_invalid");
    }
    if (Object.keys(input.workflow.inputs).length > MAX_WORKFLOW_INPUTS) {
      return err("broadcast.inputs_too_many");
    }
    return ok({ kind: "workflow", workflow: { path: input.workflow.path, inputs: { ...input.workflow.inputs } } });
  }
  const body = toLineFeeds(input.body).trim();
  const invalid = checkText(title, body);
  return invalid === null ? ok({ kind: "issue", body }) : err(invalid);
}

/** Sends the broadcast to every chosen project, SEND_CONCURRENCY at a time; a project's failure is kept on its send. */
export async function sendBroadcast(input: SendBroadcastInput): Promise<Result<{ id: string }, BroadcastErrorCode>> {
  const { db, client, clock } = input;
  const title = input.title.replace(/\s+/g, " ").trim();
  const content = getContent(input, title);
  if (!content.ok) {
    return content;
  }
  // Checked before anything is stored, claimed or dispatched, so no caller can start a run for a non-admin.
  if (content.value.kind === "workflow" && input.isSenderAdmin !== true) {
    return err("broadcast.workflow_admin_only");
  }
  if (input.repositoryKeys.length === 0) {
    return err("broadcast.no_projects");
  }
  if (client === null) {
    return err("broadcast.forge_not_configured");
  }
  const projects = await findProjects(db, input.repositoryKeys);
  if (!projects.ok) {
    return projects;
  }
  // A resubmitted form finds the broadcast it sent first and goes on with that text.
  const saved = await saveBroadcast(db, {
    ...content.value,
    id: input.id,
    title,
    sentBy: input.sentBy,
    sentByName: input.sentByName === "" ? null : input.sentByName,
    origin: input.origin,
    originClient: getOriginClient(input),
    createdAt: clock.now(),
  });
  if (!saved.ok) {
    return err("broadcast.storage_failed");
  }
  // The stored broadcast is what goes out, so only its own sender goes on with it, and only as the kind checked above.
  if (saved.value.sentBy !== input.sentBy || saved.value.kind !== content.value.kind) {
    return err("broadcast.id_taken");
  }
  // SEND_CONCURRENCY workers take the next project in the picked order until none is left.
  const pending = [...projects.value];
  const outcomes: Result<SendOutcome, BroadcastErrorCode>[] = [];
  const sendNext = async (): Promise<void> => {
    for (let project = pending.shift(); project !== undefined; project = pending.shift()) {
      outcomes.push(await sendToProject(db, client, clock, saved.value, project, input.wake ?? null, false));
    }
  };
  await Promise.all(Array.from({ length: Math.min(SEND_CONCURRENCY, pending.length) }, sendNext));
  logger.info("broadcast sent", {
    broadcast: saved.value.id,
    user_id: input.sentBy,
    projects: projects.value.length,
    sent: outcomes.filter((outcome) => outcome.ok && (outcome.value === "sent" || outcome.value === "dispatched")).length,
    failed: outcomes.filter((outcome) => !outcome.ok || outcome.value === "failed").length,
    kind: saved.value.kind,
  });
  const failed = outcomes.find((outcome) => !outcome.ok);
  if (failed !== undefined && !failed.ok) {
    return err(failed.error);
  }
  return ok({ id: saved.value.id });
}

/**
 * Sends a failed (or stale) send of a broadcast again; a sent one is refused and stays as it is. So is the send of a
 * project that left the watched list (the owner's word on #366), until the project is watched again.
 */
export async function retryBroadcastSend(input: RetrySendInput): Promise<Result<SendOutcome, BroadcastErrorCode>> {
  const { db, client, clock } = input;
  if (client === null) {
    return err("broadcast.forge_not_configured");
  }
  const [broadcast, sends] = await Promise.all([findBroadcast(db, input.broadcastId), findSends(db, input.broadcastId)]);
  if (!broadcast.ok || !sends.ok) {
    return err("broadcast.storage_failed");
  }
  if (broadcast.value === null) {
    return err("broadcast.not_found");
  }
  if (!canRetryBroadcastSend(input.actor, broadcast.value)) {
    return err("broadcast.retry_not_allowed");
  }
  const send = sends.value.find((candidate) => candidate.repositoryKey === input.repositoryKey);
  if (send === undefined) {
    return err("broadcast.send_not_found");
  }
  if (send.status === "sent" || send.status === "dispatched") {
    return err("broadcast.send_already_sent");
  }
  const repositories = await findRepositories(db);
  if (!repositories.ok) {
    return err("broadcast.storage_failed");
  }
  const watched = repositories.value.find((candidate) => candidate.key === send.repositoryKey);
  if (watched === undefined) {
    return err("broadcast.retry_not_watched");
  }
  const project: Project = { key: send.repositoryKey, fullName: send.fullName, defaultBranch: watched.defaultBranch };
  return sendToProject(db, client, clock, broadcast.value, project, input.wake ?? null, true);
}
