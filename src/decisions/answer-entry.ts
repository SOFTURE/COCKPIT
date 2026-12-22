// The one write COCKPIT makes (FR-5, NFR-7): an answer to an owner-queue entry becomes exactly one cockpit issue
// in that project; an answer to a step several entries share is one issue for all of them (cockpit #370). Each entry's
// answer is claimed in the database first, so a second answer of the same entry text (double click, two devices, the
// assistant) finds the first instead of creating another issue.
import { err, ok, type Clock, type Result } from "@softure-ai/core";
import { createLogger } from "@softure-ai/observability";
import type { Queryable } from "@softure-ai/db";
import { findAdapterReads } from "../../modules/adapters/reads.ts";
import { findForgeFacts } from "../../modules/overview/facts.ts";
import {
  claimAnswer,
  findAnswers,
  markAnswersSent,
  reclaimKeptAnswer,
  releaseAnswer,
  restoreKeptAnswer,
  takeOverStaleClaim,
  type NewAnswer,
  type StoredAnswer,
} from "../../modules/projects/answers.ts";
import { findRepositories } from "../../modules/projects/queries.ts";
import { findReads } from "../../modules/projects/reads.ts";
import type { ForgeClient, ForgeReadFailure } from "../forge/client.ts";
import { hasIssueLabel } from "../forge/issue-label.ts";
import { formatAnswerIssue } from "../forge/issues.ts";
import { parseAnswerMarkers, type Answer } from "../inbox/answer-marker.ts";
import type { OwnerQueueEntry } from "../state/state-schema.ts";
import { getActionableEntries } from "../state/owner-entries.ts";
import { getDeployedAtByKey } from "../state/release-status.ts";
import { getSameStepKey } from "../inbox/same-steps.ts";
import { wakeAfterIssue, type WakeDependencies } from "../routines/wake-issue.ts";
import { toLineFeeds } from "../form-text.ts";
import { isKeptAfter } from "../state/kept-entries.ts";
import { MAX_NOTE_LENGTH, STALE_CLAIM_MS } from "./answer-limits.ts";
export { MAX_NOTE_LENGTH };


export type AnswerErrorCode =
  | "decisions.storage_failed"
  | "decisions.forge_not_configured"
  | "decisions.note_too_long"
  | "decisions.project_not_watched"
  | "decisions.entry_gone"
  | "decisions.entry_changed"
  | "decisions.answer_in_progress"
  | "decisions.label_missing"
  | "decisions.forge_refused"
  | "decisions.forge_unauthorized"
  | "decisions.forge_rate_limited"
  | "decisions.forge_unavailable";

export interface AnswerEntryInput {
  readonly db: Queryable;
  readonly client: ForgeClient | null;
  readonly clock: Clock;
  readonly userId: string;
  /** The answerer as people read it (display name or email), kept with the answer and named in the issue (FR-16). */
  readonly answeredByName: string;
  readonly repositoryKey: string;
  readonly entryId: string;
  /** The entry text the owner saw: an answer never lands on text they did not read. */
  readonly entryText: string;
  /**
   * The other entries with the same step the answerer saw with this one: only those are answered with it. Left out (the
   * assistant), every entry the inbox shows with this one is.
   */
  readonly sameStepIds?: readonly string[] | undefined;
  readonly answer: Answer;
  readonly note: string | null;
  /** Fires the project's routines once the issue exists (CT-10); null or left out fires nothing. */
  readonly wake: WakeDependencies | null;
}

export interface SentAnswer {
  readonly answer: Answer;
  readonly issueNumber: number;
  readonly issueUrl: string;
  /** True when the entry text had been answered already and nothing new was created. */
  readonly alreadyAnswered: boolean;
}

interface Target {
  readonly key: string;
  readonly owner: string;
  readonly name: string;
  readonly fullName: string;
  readonly entry: OwnerQueueEntry;
  /** The other entries with the same step, answered together with `entry`. */
  readonly sameSteps: readonly OwnerQueueEntry[];
}

/** One entry's claimed row in the database, while its issue is being created. */
interface Claim {
  readonly id: number;
  readonly entry: OwnerQueueEntry;
  /** The settled answer this claim replaces: put back when nothing was created; null for any other claim. */
  readonly putOff: StoredAnswer | null;
}

function normalizeNote(note: string | null): string | null {
  const trimmed = toLineFeeds(note ?? "").trim();
  return trimmed === "" ? null : trimmed;
}

function toAnswerError(failure: ForgeReadFailure): AnswerErrorCode {
  switch (failure.kind) {
    case "not_found":
      // The token no longer reaches the repository, which the forge answers like a missing one.
      return "decisions.forge_refused";
    case "refused":
      return "decisions.forge_refused";
    case "unauthorized":
      return "decisions.forge_unauthorized";
    case "rate_limited":
      return "decisions.forge_rate_limited";
    case "invalid_answer":
    case "unavailable":
      return "decisions.forge_unavailable";
  }
}

async function findTarget({ db, repositoryKey, entryId, entryText, sameStepIds }: AnswerEntryInput): Promise<Result<Target, AnswerErrorCode>> {
  const [repositories, reads, facts, adapterReads] = await Promise.all([findRepositories(db), findReads(db), findForgeFacts(db), findAdapterReads(db)]);
  if (!repositories.ok || !reads.ok || !facts.ok || !adapterReads.ok) {
    return err("decisions.storage_failed");
  }
  const repository = repositories.value.find((candidate) => candidate.key === repositoryKey);
  if (repository === undefined) {
    return err("decisions.project_not_watched");
  }
  const read = reads.value.find((candidate) => candidate.key === repositoryKey);
  // The same entries the inbox shows: one it holds back or shows as the project's status cannot be answered.
  const entries = getActionableEntries(read?.state ?? null, getDeployedAtByKey(facts.value, adapterReads.value).get(repositoryKey) ?? null);
  const entry = entries.find((candidate) => candidate.id === entryId);
  if (entry === undefined) {
    return err("decisions.entry_gone");
  }
  if (toLineFeeds(entry.text) !== toLineFeeds(entryText)) {
    return err("decisions.entry_changed");
  }
  const step = getSameStepKey(entry);
  const sameSteps = entries.filter(
    (candidate) =>
      step !== null && candidate.id !== entry.id && getSameStepKey(candidate) === step && (sameStepIds === undefined || sameStepIds.includes(candidate.id)),
  );
  const [owner = "", name = ""] = repository.fullName.split("/");
  return ok({ key: repository.key, owner, name, fullName: repository.fullName, entry, sameSteps });
}

/** The forge stamps an issue to the second and by its own clock: an issue this much older than the claim is still its own. */
const FORGE_CLOCK_SLACK_MS = 60_000;

interface LeftBehindIssue {
  readonly number: number;
  readonly url: string;
  readonly title: string;
  /** Every entry the issue answers. */
  readonly entryIds: readonly string[];
}

/**
 * A cockpit issue for this entry and answer created since the claim at `since` that no other answer claims (null:
 * none): what a request that lost the forge's answer (a timeout) or died before recording it may have left behind.
 */
async function findLeftBehindIssue(
  db: Queryable,
  client: ForgeClient,
  target: Target,
  answer: Answer,
  since: Date,
): Promise<Result<LeftBehindIssue | null, AnswerErrorCode>> {
  const [issues, answers] = await Promise.all([client.listCockpitIssues(target.owner, target.name), findAnswers(db)]);
  if (!issues.ok) {
    return err(toAnswerError(issues));
  }
  if (!answers.ok) {
    return err("decisions.storage_failed");
  }
  const claimed = new Set(answers.value.filter((row) => row.issueNumber !== null).map((row) => `${row.repositoryKey}#${row.issueNumber}`));
  const issue = issues.value.find((candidate) => {
    return (
      parseAnswerMarkers(candidate.body).some((marker) => marker.entry === target.entry.id && marker.answer === answer) &&
      Date.parse(candidate.createdAt) >= since.getTime() - FORGE_CLOCK_SLACK_MS &&
      !claimed.has(`${target.key}#${candidate.number}`)
    );
  });
  return ok(issue === undefined ? null : { number: issue.number, url: issue.url, title: issue.title, entryIds: parseAnswerMarkers(issue.body).map((marker) => marker.entry) });
}

/** A settled answer on an entry its project keeps as it is: the inbox offers it again, so a new answer takes its place. */
function isPutOff(entry: OwnerQueueEntry, existing: StoredAnswer): boolean {
  return existing.status === "sent" && existing.issueClosedAt !== null && isKeptAfter(entry.source, existing.answer);
}

function toSent(existing: StoredAnswer): Result<SentAnswer, AnswerErrorCode> {
  if (existing.status !== "sent" || existing.issueNumber === null || existing.issueUrl === null) {
    return err("decisions.answer_in_progress");
  }
  return ok({ answer: existing.answer, issueNumber: existing.issueNumber, issueUrl: existing.issueUrl, alreadyAnswered: true });
}

const logger = createLogger("decisions");

/** Refusals that follow from what the member did or saw (a stale page, a double click), not from a fault. */
const EXPECTED_REFUSALS = new Set<AnswerErrorCode>([
  "decisions.note_too_long",
  "decisions.entry_gone",
  "decisions.entry_changed",
  "decisions.answer_in_progress",
  "decisions.project_not_watched",
]);

/**
 * Answers one entry (see the file's header) and logs the outcome: the project, the entry id, the answer, the issue
 * and the account id, never the note or the entry text.
 */
export async function answerEntry(input: AnswerEntryInput): Promise<Result<SentAnswer, AnswerErrorCode>> {
  const result = await answerEntryOnce(input);
  const fields = { repository: input.repositoryKey, entry: input.entryId, answer: input.answer, user_id: input.userId };
  if (result.ok) {
    logger.info(result.value.alreadyAnswered ? "entry already answered" : "entry answered", {
      ...fields,
      issue: result.value.issueNumber,
    });
  } else if (EXPECTED_REFUSALS.has(result.error)) {
    logger.info("entry answer refused", { ...fields, code: result.error });
  } else {
    logger.error("entry answer failed", { ...fields, code: result.error });
  }
  return result;
}

async function answerEntryOnce(input: AnswerEntryInput): Promise<Result<SentAnswer, AnswerErrorCode>> {
  const { db, client, clock } = input;
  const note = normalizeNote(input.note);
  if (note !== null && note.length > MAX_NOTE_LENGTH) {
    return err("decisions.note_too_long");
  }
  if (client === null) {
    return err("decisions.forge_not_configured");
  }
  const target = await findTarget(input);
  if (!target.ok) {
    return target;
  }
  const { entry, sameSteps } = target.value;
  const now = clock.now();
  const toNewAnswer = (entry: OwnerQueueEntry): NewAnswer => ({
    repositoryKey: input.repositoryKey,
    fullName: target.value.fullName,
    entryId: entry.id,
    entryText: entry.text,
    entryKind: entry.kind,
    entrySource: entry.source,
    entryItem: entry.item,
    answer: input.answer,
    note,
    answeredBy: input.userId,
    answeredByName: input.answeredByName,
    answeredAt: now,
  });
  const newAnswer = toNewAnswer(entry);

  const claim = await claimAnswer(db, newAnswer);
  if (!claim.ok) {
    return err("decisions.storage_failed");
  }
  let claimId: number;
  let putOff: StoredAnswer | null = null;
  let deadRequestAt: Date | null = null;
  if (claim.value.kind === "claimed") {
    claimId = claim.value.id;
  } else if (isPutOff(entry, claim.value.existing)) {
    const reclaimed = await reclaimKeptAnswer(db, claim.value.existing, newAnswer);
    if (!reclaimed.ok) {
      return err("decisions.storage_failed");
    }
    if (!reclaimed.value) {
      return err("decisions.answer_in_progress");
    }
    putOff = claim.value.existing;
    claimId = putOff.id;
  } else {
    const existing = claim.value.existing;
    if (existing.status === "sent" || now.getTime() - existing.answeredAt.getTime() < STALE_CLAIM_MS) {
      return toSent(existing);
    }
    // The request that died may have created the issue before it could record it. Looked up before the claim is taken
    // over: while the forge does not say, the claim keeps the dead request's answer and time for the next look.
    const lookup = await findLeftBehindIssue(db, client, target.value, existing.answer, existing.answeredAt);
    if (!lookup.ok) {
      return lookup;
    }
    const leftBehind = lookup.value;
    const tookOver = await takeOverStaleClaim(db, existing.id, new Date(now.getTime() - STALE_CLAIM_MS), newAnswer);
    if (!tookOver.ok) {
      return err("decisions.storage_failed");
    }
    if (!tookOver.value) {
      return err("decisions.answer_in_progress");
    }
    if (leftBehind !== null) {
      // The dead request had claimed every entry its issue answers: they are recorded with it.
      const others = await takeOverSameSteps(db, sameSteps.filter((same) => leftBehind.entryIds.includes(same.id)), toNewAnswer);
      if (!others.ok) {
        return others;
      }
      // The issue carries the dead request's answer, so the rows keep that answer, not this request's.
      const recorded = await markAnswersSent(db, [existing.id, ...others.value], leftBehind, {
        answer: existing.answer,
        note: existing.note,
        answeredBy: existing.answeredBy,
        answeredByName: existing.answeredByName,
        answeredAt: existing.answeredAt,
      });
      if (!recorded.ok) {
        return err("decisions.storage_failed");
      }
      await wakeAfterIssue(input.wake ?? null, { repositoryKey: target.value.key, fullName: target.value.fullName, ...leftBehind });
      return ok({ answer: existing.answer, issueNumber: leftBehind.number, issueUrl: leftBehind.url, alreadyAnswered: true });
    }
    claimId = existing.id;
    deadRequestAt = existing.answeredAt;
  }

  const others = await claimSameSteps(db, { sameSteps, toNewAnswer, deadRequestAt });
  if (!others.ok) {
    const released = await releaseClaims(db, [{ id: claimId, entry, putOff }]);
    return released ? others : err("decisions.storage_failed");
  }
  return createIssueForClaims({
    db,
    client,
    target: target.value,
    claims: [{ id: claimId, entry, putOff }, ...others.value],
    answer: input.answer,
    note,
    answeredBy: input.answeredByName,
    since: now,
    wake: input.wake ?? null,
  });
}

/** Lets go of claims whose issue was not created: a settled answer comes back, any other entry is open again. */
async function releaseClaims(db: Queryable, claims: readonly Claim[]): Promise<boolean> {
  let isReleased = true;
  for (const { id, putOff } of claims) {
    const released = putOff === null ? await releaseAnswer(db, id) : await restoreKeptAnswer(db, putOff);
    isReleased = released.ok && isReleased;
  }
  return isReleased;
}

interface ClaimSameStepsInput {
  readonly sameSteps: readonly OwnerQueueEntry[];
  readonly toNewAnswer: (entry: OwnerQueueEntry) => NewAnswer;
  /** When the request that died without an issue claimed its entries, and this one took it over; null otherwise. */
  readonly deadRequestAt: Date | null;
}

/**
 * Claims the other entries with the same step; one that already has an answer of its own keeps it and is left out. The
 * claims of the dead request this one took over are taken over too.
 */
async function claimSameSteps(db: Queryable, { sameSteps, toNewAnswer, deadRequestAt }: ClaimSameStepsInput): Promise<Result<Claim[], AnswerErrorCode>> {
  const claims: Claim[] = [];
  for (const entry of sameSteps) {
    const claim = await claimSameStep(db, entry, toNewAnswer(entry), deadRequestAt);
    if (!claim.ok) {
      await releaseClaims(db, claims);
      return claim;
    }
    if (claim.value !== null) {
      claims.push(claim.value);
    }
  }
  return ok(claims);
}

/** Claims one more entry for the answer; null when it has an answer of its own. */
async function claimSameStep(db: Queryable, entry: OwnerQueueEntry, answer: NewAnswer, deadRequestAt: Date | null): Promise<Result<Claim | null, AnswerErrorCode>> {
  const claim = await claimAnswer(db, answer);
  if (!claim.ok) {
    return err("decisions.storage_failed");
  }
  if (claim.value.kind === "claimed") {
    return ok({ id: claim.value.id, entry, putOff: null });
  }
  const { existing } = claim.value;
  if (isPutOff(entry, existing)) {
    const reclaimed = await reclaimKeptAnswer(db, existing, answer);
    return reclaimed.ok ? ok(reclaimed.value ? { id: existing.id, entry, putOff: existing } : null) : err("decisions.storage_failed");
  }
  if (deadRequestAt !== null && existing.status === "creating" && existing.answeredAt.getTime() === deadRequestAt.getTime()) {
    const tookOver = await takeOverStaleClaim(db, existing.id, new Date(answer.answeredAt.getTime() - STALE_CLAIM_MS), answer);
    return tookOver.ok ? ok(tookOver.value ? { id: existing.id, entry, putOff: null } : null) : err("decisions.storage_failed");
  }
  return ok(null);
}

/** The claims a request that died left on the other entries of its issue, taken over; one no longer stale is left alone. */
async function takeOverSameSteps(
  db: Queryable,
  sameSteps: readonly OwnerQueueEntry[],
  toNewAnswer: (entry: OwnerQueueEntry) => NewAnswer,
): Promise<Result<number[], AnswerErrorCode>> {
  const ids: number[] = [];
  for (const entry of sameSteps) {
    const answer = toNewAnswer(entry);
    const claim = await claimAnswer(db, answer);
    if (!claim.ok) {
      return err("decisions.storage_failed");
    }
    if (claim.value.kind === "claimed") {
      ids.push(claim.value.id);
      continue;
    }
    const { existing } = claim.value;
    const tookOver = await takeOverStaleClaim(db, existing.id, new Date(answer.answeredAt.getTime() - STALE_CLAIM_MS), answer);
    if (!tookOver.ok) {
      return err("decisions.storage_failed");
    }
    if (tookOver.value) {
      ids.push(existing.id);
    }
  }
  return ok(ids);
}

async function createIssueForClaims(options: {
  readonly db: Queryable;
  readonly client: ForgeClient;
  readonly target: Target;
  /** The answered entry's claim first, then those of the entries with the same step. */
  readonly claims: readonly Claim[];
  readonly answer: Answer;
  readonly note: string | null;
  readonly answeredBy: string;
  readonly since: Date;
  readonly wake: WakeDependencies | null;
}): Promise<Result<SentAnswer, AnswerErrorCode>> {
  const { db, client, target, claims, answer } = options;
  const release = async (code: AnswerErrorCode): Promise<Result<SentAnswer, AnswerErrorCode>> => {
    return err((await releaseClaims(db, claims)) ? code : "decisions.storage_failed");
  };

  const label = await hasIssueLabel(client, target.owner, target.name);
  if (!label.ok) {
    return release(toAnswerError(label));
  }
  if (!label.value) {
    // FR-5: never an unlabelled issue.
    return release("decisions.label_missing");
  }

  const issueToCreate = formatAnswerIssue({ entry: target.entry, sameSteps: claims.slice(1).map((claim) => claim.entry), answer, note: options.note, answeredBy: options.answeredBy });
  const created = await client.createIssue(target.owner, target.name, issueToCreate);
  let issue: { number: number; url: string; title: string } | null = created.ok ? { ...created.value, title: issueToCreate.title } : null;
  if (!created.ok && (created.kind === "unavailable" || created.kind === "invalid_answer")) {
    // The forge may have created the issue and lost its answer: adopt it rather than invite a second one.
    const adopted = await findLeftBehindIssue(db, client, target, answer, options.since);
    if (!adopted.ok) {
      // Nobody knows whether the issue exists: the claim stays, and an answer after it went stale looks again.
      return err(toAnswerError(created));
    }
    issue = adopted.value;
  }
  if (issue === null) {
    return release(created.ok ? "decisions.forge_unavailable" : toAnswerError(created));
  }
  const recorded = await markAnswersSent(db, claims.map((claim) => claim.id), issue);
  if (!recorded.ok) {
    // The issue exists; the claim stays, and a later answer adopts the issue once the claim is stale.
    return err("decisions.storage_failed");
  }
  // The issue exists and is recorded first; a fire that fails is shown with a Retry, never as the answer's failure.
  await wakeAfterIssue(options.wake, { repositoryKey: target.key, fullName: target.fullName, ...issue });
  return ok({ answer, issueNumber: issue.number, issueUrl: issue.url, alreadyAnswered: false });
}
