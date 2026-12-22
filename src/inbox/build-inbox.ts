// The decision inbox (FR-4, FR-6): every owner-queue entry of every watched project, oldest first, with its answer
// state from COCKPIT's own answers and from cockpit issues; answers whose entry has left form the history.
import { z } from "zod";
import { STALE_CLAIM_MS } from "../decisions/answer-limits.ts";
import { isKeptAfter } from "../state/kept-entries.ts";
import { isReleaseStatus } from "../state/release-status.ts";
import type { OwnerQueueEntry } from "../state/state-schema.ts";
import { getActionableEntries } from "../state/owner-entries.ts";
import { getStoredEntries } from "../state/stored-entries.ts";
import type { IssueWake } from "../routines/wake-view.ts";
import { parseAnswerMarkers, type Answer } from "./answer-marker.ts";
import { getSameStepKey } from "./same-steps.ts";

export type AnswerState =
  | { readonly kind: "open" }
  /**
   * Put off: the project recorded a "later" answer the older way, so the entry stays in its queue carrying
   * `(later: #N)`, or it keeps the entry as it is after a "later" (the package-update routine's owner work). It is
   * shown apart and not counted as waiting; it can still be answered. The URL is null when the scan did not store #N.
   */
  | { readonly kind: "deferred"; readonly issueNumber: number; readonly issueUrl: string | null }
  | { readonly kind: "sending"; readonly answer: Answer }
  | {
      readonly kind: "sent" | "done";
      readonly answer: Answer;
      readonly issueNumber: number;
      readonly issueUrl: string;
      /** Who answered (FR-16); null for an issue created outside COCKPIT or an answer older than the record of it. */
      readonly answeredBy: string | null;
    };

/** An answer COCKPIT recorded (projects.answers), as the inbox needs it. */
export interface InboxAnswer {
  readonly repositoryKey: string;
  readonly fullName: string;
  readonly entryId: string;
  readonly entryText: string;
  /** The answered entry's kind as stored with the answer; absent where a caller does not know it. */
  readonly entryKind?: OwnerQueueEntry["kind"];
  /** Where the answered entry stood (its file and section); absent where a caller does not know it. */
  readonly entrySource?: string;
  readonly answer: Answer;
  readonly note: string | null;
  readonly answeredByName: string | null;
  readonly answeredAt: Date;
  readonly status: "creating" | "sent";
  readonly issueNumber: number | null;
  readonly issueUrl: string | null;
  /**
   * When the scan saw the answer's own issue closed, read by its number whatever labels it carries (#166); null or
   * absent while it is not known to be closed.
   */
  readonly issueClosedAt?: Date | null;
}

/** An answer given to an earlier wording of an entry that the project has reworded since (FR-6). */
export interface PreviousAnswer {
  readonly answer: Answer;
  readonly issueNumber: number;
  readonly issueUrl: string;
}

/** An answer whose entry the project no longer lists. */
export interface HistoryRow {
  readonly projectName: string;
  readonly entryText: string;
  /** Null when the answer's record does not carry it; reads as for a decision. */
  readonly entryKind: OwnerQueueEntry["kind"] | null;
  readonly answer: Answer;
  readonly note: string | null;
  readonly answeredBy: string | null;
  readonly answeredAt: Date;
  readonly issueNumber: number;
  readonly issueUrl: string;
  readonly done: boolean;
}

export interface InboxRow {
  readonly projectKey: string;
  readonly projectName: string;
  readonly entry: OwnerQueueEntry;
  /** The project's other entries with the same step and answer state, shown and answered with this one; absent when none. */
  readonly sameSteps?: readonly OwnerQueueEntry[];
  /** Whole days since `since` in the app's time zone; null when the entry has no date. */
  readonly ageDays: number | null;
  readonly answer: AnswerState;
  /** Set when the entry is open again because its text changed after an earlier answer. */
  readonly previousAnswer: PreviousAnswer | null;
  /** The routine fires of the answer's issue (CT-10); absent or null when none are recorded. */
  readonly wake?: IssueWake | null;
  /** The title of the roadmap the entry's source file holds, as the project's state names it; null when unknown. */
  readonly sourceTitle: string | null;
}

export interface Inbox {
  readonly rows: readonly InboxRow[];
  /** Entries nobody has answered yet: the one count every "waiting" counter shows (`countWaitingRows`). */
  readonly unansweredCount: number;
  /** Entries answered through a cockpit issue that the project still lists until it settles them. */
  readonly answeredCount: number;
  /** Entries the owner put off (`deferred`), listed last in `rows`. */
  readonly deferredCount: number;
  /** Newest first. */
  readonly history: readonly HistoryRow[];
}

export interface InboxSource {
  readonly key: string;
  readonly fullName: string;
  /** The last good state as stored; read defensively. */
  readonly state: unknown;
  readonly issues: unknown;
  /** When the release in production was published (`getDeployedAt`); absent or null when not known. */
  readonly deployedAt?: string | null;
}

const storedIssueSchema = z.object({ number: z.number(), state: z.enum(["open", "closed"]), body: z.string(), url: z.string() });

const DAY_MS = 86_400_000;

const roadmapTitleSchema = z.object({ path: z.string(), title: z.string().nullable() });
const roadmapTitlesSchema = z.object({
  active_roadmap: z.unknown().optional(),
  queued: z.array(z.unknown()).optional(),
});

/** Each roadmap file the state lists (the active one and the queued ones) with its title, read defensively. */
export function getRoadmapTitles(state: unknown): ReadonlyMap<string, string> {
  const parsed = roadmapTitlesSchema.safeParse(state);
  if (!parsed.success) {
    return new Map();
  }
  const titles = new Map<string, string>();
  for (const value of [parsed.data.active_roadmap, ...(parsed.data.queued ?? [])]) {
    const roadmap = roadmapTitleSchema.safeParse(value);
    if (roadmap.success && roadmap.data.title !== null && roadmap.data.title.trim() !== "") {
      titles.set(roadmap.data.path, roadmap.data.title.trim());
    }
  }
  return titles;
}

/** The source's file: `path/file.md#Heading` → `path/file.md`. */
function getSourceFile(source: string): string {
  return source.split("#")[0] ?? source;
}

/**
 * The project's own record of a "later" answer kept in the entry text: `(later: #N)`, also with more words before the
 * closing parenthesis. Since SOFTURE/SKILLS 0.37.0 a "later" moves the item to the later roadmap instead, so the
 * entry leaves the queue; this reads projects that settled the older way (WORKFLOW §8.6).
 */
const DEFERRAL_PATTERN = /\(later: #(\d+)\b/;

function getDeferredIssueNumber(text: string): number | null {
  const match = DEFERRAL_PATTERN.exec(text);
  return match?.[1] === undefined ? null : Number(match[1]);
}

/**
 * Where an entry belongs, the one definition every inbox counter and list uses: `waiting` (nobody answered it yet),
 * `answered` (its cockpit issue is being created, sent or done, and the project still lists the entry until it settles
 * it) or `deferred` (put off: `(later: #N)` in its text, or kept by its project after the answer). Only `waiting` counts as waiting for the owner.
 */
export type InboxSection = "waiting" | "answered" | "deferred";

export function getInboxSection(row: Pick<InboxRow, "answer">): InboxSection {
  switch (row.answer.kind) {
    case "open":
      return "waiting";
    case "deferred":
      return "deferred";
    case "sending":
    case "sent":
    case "done":
      return "answered";
  }
}

export function isWaitingRow(row: Pick<InboxRow, "answer">): boolean {
  return getInboxSection(row) === "waiting";
}

export function isAnsweredRow(row: InboxRow): boolean {
  return getInboxSection(row) === "answered";
}

export function isDeferredRow(row: InboxRow): boolean {
  return getInboxSection(row) === "deferred";
}

/** How many of `rows` wait for the owner's answer: the number the sidebar, the tabs and every heading show. */
export function countWaitingRows(rows: readonly Pick<InboxRow, "answer">[]): number {
  return rows.filter(isWaitingRow).length;
}

/** `YYYY-MM-DD` of `date` in `timeZone`. */
export function toLocalDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Whole days from `since` to `today` (both `YYYY-MM-DD`); null without a date. */
export function getAgeDays(since: string | null, today: string): number | null {
  if (since === null || !/^\d{4}-\d{2}-\d{2}/.test(since)) {
    return null;
  }
  const days = Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${since.slice(0, 10)}T00:00:00Z`)) / DAY_MS);
  return Number.isFinite(days) ? Math.max(0, days) : null;
}

type StoredIssue = z.infer<typeof storedIssueSchema>;

function getIssues(issues: unknown): StoredIssue[] {
  const parsed = z.array(z.unknown()).safeParse(issues);
  if (!parsed.success) {
    return [];
  }
  return parsed.data.flatMap((value) => {
    const issue = storedIssueSchema.safeParse(value);
    return issue.success ? [issue.data] : [];
  });
}

/**
 * Answers from cockpit issues no recorded answer claims: those created outside COCKPIT count too (FR-6). An issue older
 * than the one COCKPIT recorded for the entry is an earlier answer (a "later" answered again), never the current one.
 */
function getMarkerAnswers(issues: readonly StoredIssue[], ownAnswers: readonly InboxAnswer[]): Map<string, AnswerState> {
  const newestOwn = new Map<string, number>();
  const claimed = new Set<number>();
  for (const { entryId, issueNumber } of ownAnswers) {
    if (issueNumber !== null) {
      claimed.add(issueNumber);
      newestOwn.set(entryId, Math.max(newestOwn.get(entryId) ?? 0, issueNumber));
    }
  }
  const answers = new Map<string, AnswerState>();
  for (const issue of issues) {
    for (const marker of claimed.has(issue.number) ? [] : parseAnswerMarkers(issue.body)) {
      // The newest issue for an entry wins: the list comes newest first, so keep the first seen.
      if (issue.number < (newestOwn.get(marker.entry) ?? 0) || answers.has(marker.entry)) {
        continue;
      }
      answers.set(marker.entry, {
        kind: issue.state === "closed" ? "done" : "sent",
        answer: marker.answer,
        issueNumber: issue.number,
        issueUrl: issue.url,
        answeredBy: null,
      });
    }
  }
  return answers;
}

function compareRows(left: InboxRow, right: InboxRow): number {
  const deferredOrder = Number(isDeferredRow(left)) - Number(isDeferredRow(right));
  if (deferredOrder !== 0) {
    return deferredOrder;
  }
  const leftSince = left.entry.since ?? "9999";
  const rightSince = right.entry.since ?? "9999";
  return (
    leftSince.localeCompare(rightSince) ||
    left.projectName.localeCompare(right.projectName) ||
    left.entry.id.localeCompare(right.entry.id)
  );
}

/** An answer is done once its own issue is closed: seen in the listed cockpit issues or stored by the scan. */
function isAnswerDone(answer: InboxAnswer, issueNumber: number, closed: ReadonlySet<number>): boolean {
  return closed.has(issueNumber) || (answer.issueClosedAt ?? null) !== null;
}

/**
 * Whether the answer's request is gone without a recorded issue (it died, or the forge never said whether the issue
 * exists). The entry is open again then: only a new answer takes the claim over, and it looks for the issue first.
 */
function isLeftBehind(answer: InboxAnswer, now: Date): boolean {
  return answer.status === "creating" && now.getTime() - answer.answeredAt.getTime() > STALE_CLAIM_MS;
}

function toAnswerState(answer: InboxAnswer, closed: ReadonlySet<number>): AnswerState {
  if (answer.status === "creating" || answer.issueNumber === null || answer.issueUrl === null) {
    return { kind: "sending", answer: answer.answer };
  }
  return {
    kind: isAnswerDone(answer, answer.issueNumber, closed) ? "done" : "sent",
    answer: answer.answer,
    issueNumber: answer.issueNumber,
    issueUrl: answer.issueUrl,
    answeredBy: answer.answeredByName,
  };
}

/** A done answer on an entry its project keeps as it is: put off, so it can be answered again. */
function deferKeptEntry(entry: OwnerQueueEntry, state: AnswerState): AnswerState {
  return state.kind === "done" && isKeptAfter(entry.source, state.answer)
    ? { kind: "deferred", issueNumber: state.issueNumber, issueUrl: state.issueUrl }
    : state;
}

/** Whether `text` cites issue `#number` (not a longer number that starts with the same digits). */
function citesIssue(text: string, issueNumber: number): boolean {
  return new RegExp(`#${String(issueNumber)}(?!\\d)`).test(text);
}

/**
 * The answer an entry still carries after its project re-worded it while settling that answer: the new text cites the
 * answer's issue. That is the project's own bookkeeping, never a new question, so it must not open the entry again. An
 * entry that cites the issue from another section is what the answer left for the owner (WORKFLOW §8.6: a new entry
 * under "Before the next release", which keeps the id), so it is a question of its own. So is one that is still listed
 * once the issue is closed: the project settled the answer, and what it kept in the queue waits for the owner.
 */
function getSettlingAnswer(answers: readonly InboxAnswer[], entry: OwnerQueueEntry, closed: ReadonlySet<number>): InboxAnswer | undefined {
  // Answers come oldest first: the newest one the text cites wins.
  return answers.findLast(
    (answer) =>
      answer.entryId === entry.id &&
      (answer.entrySource === undefined || answer.entrySource === entry.source) &&
      answer.issueNumber !== null &&
      !isAnswerDone(answer, answer.issueNumber, closed) &&
      citesIssue(entry.text, answer.issueNumber),
  );
}

function getPreviousAnswer(answers: readonly InboxAnswer[], entry: OwnerQueueEntry): PreviousAnswer | null {
  // Answers come oldest first: the last earlier wording that became an issue wins.
  const earlier = answers.filter((answer) => answer.entryId === entry.id && answer.entryText !== entry.text);
  for (const answer of earlier.reverse()) {
    if (answer.issueNumber !== null && answer.issueUrl !== null) {
      return { answer: answer.answer, issueNumber: answer.issueNumber, issueUrl: answer.issueUrl };
    }
  }
  return null;
}

/** What tells two answer states apart for one shown entry: the issue behind them, or that there is none yet. */
function getAnswerKey({ answer, previousAnswer }: InboxRow): string {
  const issue = "issueNumber" in answer ? answer.issueNumber : null;
  return JSON.stringify([answer.kind, "answer" in answer ? answer.answer : null, issue, previousAnswer?.issueNumber ?? null]);
}

/** One project's rows with the same steps merged into the oldest of them. */
function mergeSameSteps(rows: readonly InboxRow[]): InboxRow[] {
  const merged = new Map<string, InboxRow>();
  for (const row of [...rows].sort(compareRows)) {
    const step = getSameStepKey(row.entry);
    const key = step === null ? `entry ${row.entry.id}` : `${step} ${getAnswerKey(row)}`;
    const first = merged.get(key);
    merged.set(key, first === undefined ? row : { ...first, sameSteps: [...(first.sameSteps ?? []), row.entry] });
  }
  return [...merged.values()];
}

/** The answers given earlier, one per issue: an answer to several entries with the same step is one issue. */
function mergeByIssue(history: readonly HistoryRow[]): HistoryRow[] {
  const byIssue = new Map<string, HistoryRow>();
  for (const row of history) {
    if (!byIssue.has(row.issueUrl)) {
      byIssue.set(row.issueUrl, row);
    }
  }
  return [...byIssue.values()];
}

export function buildInbox(sources: readonly InboxSource[], now: Date, timeZone: string, answers: readonly InboxAnswer[] = []): Inbox {
  const today = toLocalDate(now, timeZone);
  const allRows: InboxRow[] = [];
  const history: HistoryRow[] = [];
  const watched = new Set(sources.map((source) => source.key));
  for (const source of sources) {
    const issues = getIssues(source.issues);
    const closed = new Set(issues.filter((issue) => issue.state === "closed").map((issue) => issue.number));
    const ownAnswers = answers.filter((answer) => answer.repositoryKey === source.key && !isLeftBehind(answer, now));
    const markerAnswers = getMarkerAnswers(issues, ownAnswers);
    const entries = getActionableEntries(source.state, source.deployedAt ?? null);
    const rows: InboxRow[] = [];
    const issueUrls = new Map(issues.map((issue) => [issue.number, issue.url]));
    const roadmapTitles = getRoadmapTitles(source.state);
    for (const entry of entries) {
      const sourceTitle = roadmapTitles.get(getSourceFile(entry.source)) ?? null;
      const deferredIssue = getDeferredIssueNumber(entry.text);
      const ownAnswer = ownAnswers.find((answer) => answer.entryId === entry.id && answer.entryText === entry.text);
      if (deferredIssue !== null && ownAnswer === undefined) {
        rows.push({
          projectKey: source.key,
          projectName: source.fullName,
          entry,
          ageDays: getAgeDays(entry.since, today),
          answer: { kind: "deferred", issueNumber: deferredIssue, issueUrl: issueUrls.get(deferredIssue) ?? null },
          previousAnswer: null,
          sourceTitle,
        });
        continue;
      }
      const current = ownAnswer ?? getSettlingAnswer(ownAnswers, entry, closed);
      rows.push({
        projectKey: source.key,
        projectName: source.fullName,
        entry,
        ageDays: getAgeDays(entry.since, today),
        answer: deferKeptEntry(entry, current === undefined ? (markerAnswers.get(entry.id) ?? { kind: "open" }) : toAnswerState(current, closed)),
        previousAnswer: current === undefined ? getPreviousAnswer(ownAnswers, entry) : null,
        sourceTitle,
      });
    }
    allRows.push(...mergeSameSteps(rows));
    if (source.state !== null) {
      // A step held back until its release is still listed: its answer is not history yet. A release word is no entry.
      const listed = new Set(getStoredEntries(source.state).filter((entry) => !isReleaseStatus(entry)).map((entry) => entry.id));
      history.push(...ownAnswers.filter((answer) => !listed.has(answer.entryId)).flatMap((answer) => toHistoryRow(answer, closed)));
    }
  }
  // Answers of projects no longer watched stay in the history (FR-6).
  history.push(...answers.filter((answer) => !watched.has(answer.repositoryKey)).flatMap((answer) => toHistoryRow(answer, new Set())));
  const rows = allRows.sort(compareRows);
  history.sort((left, right) => right.answeredAt.getTime() - left.answeredAt.getTime());
  return {
    rows,
    unansweredCount: countWaitingRows(rows),
    answeredCount: rows.filter(isAnsweredRow).length,
    deferredCount: rows.filter(isDeferredRow).length,
    history: mergeByIssue(history),
  };
}

function toHistoryRow(answer: InboxAnswer, closed: ReadonlySet<number>): HistoryRow[] {
  if (answer.issueNumber === null || answer.issueUrl === null) {
    return [];
  }
  return [
    {
      projectName: answer.fullName,
      entryText: answer.entryText,
      entryKind: answer.entryKind ?? null,
      answer: answer.answer,
      note: answer.note,
      answeredBy: answer.answeredByName,
      answeredAt: answer.answeredAt,
      issueNumber: answer.issueNumber,
      issueUrl: answer.issueUrl,
      done: isAnswerDone(answer, answer.issueNumber, closed),
    },
  ];
}
