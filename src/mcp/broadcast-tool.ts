// The broadcast write tools' own part (CT-41, CT-43): their input, the step from the assistant's call to the panel's rule, and
// its answer. The rule itself is `sendBroadcast` (src/broadcast/send-broadcast.ts), never a copy.
import { err, ok, type Result } from "@softure-ai/core";
import { z } from "zod";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { StoredSend } from "../../modules/projects/broadcasts.ts";
import { MAX_BODY_LENGTH, MAX_TITLE_LENGTH } from "../broadcast/broadcast-limits.ts";
import { SEND_FAILURES, type BroadcastErrorCode, type SendFailure, type SendOutcome } from "../broadcast/send-broadcast.ts";
import { parseRepositoryName } from "../forge/repository-name.ts";

type BroadcastToolCopy = AppMessages["mcp"]["tools"]["sendBroadcast"];

/** As many projects as the panel's form accepts. */
const MAX_PROJECTS = 500;

/** The tool's input, its fields described in the app's language. */
export function createSendBroadcastInput(copy: BroadcastToolCopy) {
  return z.object({
    // Longer text, and an empty list of projects, are refused by the rule with the panel's own message.
    title: z.string().max(MAX_TITLE_LENGTH * 2).describe(copy.titleInput),
    body: z.string().max(MAX_BODY_LENGTH * 2).describe(copy.bodyInput),
    projects: z.array(z.string().min(1).max(200)).max(MAX_PROJECTS).describe(copy.projectsInput),
    requestId: z.uuid().optional().describe(copy.requestIdInput),
  });
}

export type SendBroadcastToolInput = z.infer<ReturnType<typeof createSendBroadcastInput>>;

/** What the rule needs besides the database, the forge, the clock and the wake, which production wires once. */
export interface BroadcastRequest {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly repositoryKeys: readonly string[];
  readonly userId: string;
  /** The calling client's name from the MCP identity; null when COCKPIT cannot name it. */
  readonly clientName: string | null;
}

export type BroadcastSender = (request: BroadcastRequest) => Promise<Result<{ id: string; sends: readonly StoredSend[] }, BroadcastErrorCode>>;

/** The request for the rule; a malformed project name is refused before the rule runs. */
export function toBroadcastRequest(options: {
  readonly input: SendBroadcastToolInput;
  readonly userId: string;
  readonly clientName: string | null;
  readonly createId?: () => string;
}): Result<BroadcastRequest, "mcp.project_invalid"> {
  const { input, userId, clientName, createId = () => crypto.randomUUID() } = options;
  const repositoryKeys: string[] = [];
  for (const project of input.projects) {
    const name = parseRepositoryName(project);
    if (!name.ok) {
      return err("mcp.project_invalid");
    }
    repositoryKeys.push(name.value.key);
  }
  return ok({ id: input.requestId ?? createId(), title: input.title, body: input.body, repositoryKeys, userId, clientName });
}

type RetryToolCopy = AppMessages["mcp"]["tools"]["retryBroadcastSend"];

/** The retry tool's input (CT-43): the broadcast and the one project whose send failed. */
export function createRetryBroadcastSendInput(copy: RetryToolCopy) {
  return z.object({
    // A broadcast id is a UUID column: anything else is refused before the database is asked.
    broadcastId: z.uuid().describe(copy.broadcastIdInput),
    project: z.string().min(1).max(200).describe(copy.projectInput),
  });
}

export type RetryBroadcastSendToolInput = z.infer<ReturnType<typeof createRetryBroadcastSendInput>>;

/** What the panel's retry rule needs besides the database, the forge, the clock and the wake. */
export interface RetryRequest {
  readonly broadcastId: string;
  readonly repositoryKey: string;
}

/** A retry asked by the token's account; the rule lets only the broadcast's sender or an admin retry (#319). */
export interface AccountRetryRequest extends RetryRequest {
  readonly userId: string;
}

export type BroadcastRetrier = (request: AccountRetryRequest) => Promise<Result<SendOutcome, BroadcastErrorCode>>;

/** The request for the retry rule; a malformed project name is refused before the rule runs. */
export function toRetryRequest(input: RetryBroadcastSendToolInput): Result<RetryRequest, "mcp.project_invalid"> {
  const name = parseRepositoryName(input.project);
  return name.ok ? ok({ broadcastId: input.broadcastId, repositoryKey: name.value.key }) : err("mcp.project_invalid");
}

/** The panel's own wording for every refusal of the rule, so both paths say the same. */
export function getBroadcastErrorHints(errors: AppMessages["broadcast"]["errors"]): Readonly<Record<BroadcastErrorCode, string>> {
  return {
    "broadcast.storage_failed": errors.storage_failed,
    "broadcast.forge_not_configured": errors.forge_not_configured,
    "broadcast.title_missing": errors.title_missing,
    "broadcast.title_too_long": errors.title_too_long,
    "broadcast.body_missing": errors.body_missing,
    "broadcast.body_too_long": errors.body_too_long,
    "broadcast.no_projects": errors.no_projects,
    "broadcast.project_not_watched": errors.project_not_watched,
    "broadcast.not_found": errors.not_found,
    "broadcast.send_not_found": errors.send_not_found,
    "broadcast.send_already_sent": errors.send_already_sent,
    "broadcast.retry_not_allowed": errors.retry_not_allowed,
    "broadcast.retry_not_watched": errors.retry_not_watched,
    "broadcast.workflow_invalid": errors.workflow_invalid,
    "broadcast.inputs_invalid": errors.inputs_invalid,
    "broadcast.inputs_too_many": errors.inputs_too_many,
    "broadcast.workflow_admin_only": errors.workflow_admin_only,
    "broadcast.id_taken": errors.id_taken,
  };
}

function isSendFailure(value: string | null): value is SendFailure {
  return SEND_FAILURES.some((failure) => failure === value);
}

export type ProjectSendValue =
  | { readonly project: string; readonly state: "sent"; readonly issueNumber: number; readonly issueUrl: string }
  | { readonly project: string; readonly state: "failed"; readonly reason: string }
  | { readonly project: string; readonly state: "in_progress" };

function toProjectSendValue(send: StoredSend, failures: AppMessages["broadcast"]["failures"]): ProjectSendValue {
  if (send.status === "sent" && send.issueNumber !== null && send.issueUrl !== null) {
    return { project: send.fullName, state: "sent", issueNumber: send.issueNumber, issueUrl: send.issueUrl };
  }
  if (send.status === "failed") {
    return { project: send.fullName, state: "failed", reason: failures[isSendFailure(send.failure) ? send.failure : "forge_unavailable"] };
  }
  return { project: send.fullName, state: "in_progress" };
}

/** What the tool answers: values COCKPIT wrote, no repository text; projects in the order the assistant named them. */
export function toBroadcastSentValue(options: {
  readonly id: string;
  readonly sends: readonly StoredSend[];
  readonly repositoryKeys: readonly string[];
  readonly appOrigin: string;
  readonly messages: AppMessages;
}) {
  const { id, sends, repositoryKeys, appOrigin, messages } = options;
  const order = [...new Set(repositoryKeys)];
  const projects = order
    .map((key) => sends.find((send) => send.repositoryKey === key))
    .filter((send): send is StoredSend => send !== undefined)
    .map((send) => toProjectSendValue(send, messages.broadcast.failures));
  const count = (state: ProjectSendValue["state"]) => projects.filter((project) => project.state === state).length;
  return {
    broadcastId: id,
    url: new URL(`/broadcast/${encodeURIComponent(id)}`, appOrigin).toString(),
    projects,
    message: fillMessage(messages.mcp.tools.sendBroadcast.sentSummary, {
      sent: count("sent"),
      total: projects.length,
      failed: count("failed"),
      inProgress: count("in_progress"),
    }),
  };
}
