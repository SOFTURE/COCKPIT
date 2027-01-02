// What the read tools answer: the values the overview and inbox screens render, as plain JSON (FR-13).
import type { CiUsage } from "../ci-usage/build-ci-usage.ts";
import { parseRepositoryName } from "../forge/repository-name.ts";
import type { LogErrorsView } from "../adapters/log-errors/log-errors-view.ts";
import type { HistoryRow, Inbox, InboxRow } from "../inbox/build-inbox.ts";
import { getEntryItems } from "../inbox/same-steps.ts";
import type { Overview, OverviewRow } from "../overview/build-overview.ts";
import { err, ok, type Result } from "@softure-ai/core";

export type ProjectLookupError = "mcp.project_invalid" | "mcp.project_unknown";

/** The log errors the Production tab shows (GH-4): `null` without a logs source, the count with its window and link, or unknown. */
function toLogErrorsAnswer(logErrors: LogErrorsView) {
  switch (logErrors.kind) {
    case "none":
      return null;
    case "counted":
      return { kind: "counted" as const, count: logErrors.count, window: `${logErrors.windowHours}h`, link: logErrors.exploreUrl };
    case "unknown":
      return { kind: "unknown" as const, reason: logErrors.reason };
  }
}

/** One overview row, with the read time as ISO text, what waits for a release (RF-3), the health the panel shows (FR-17) and the log errors (GH-4). */
export function toProjectAnswer(row: OverviewRow) {
  return {
    project: row.fullName,
    status: row.status,
    brokenReasons: row.brokenReasons,
    read: { status: row.readStatus, at: row.readAt?.toISOString() ?? null },
    numbers: row.numbers,
    release: row.release === null ? null : { ...row.release, lastDeployAt: row.freshness?.lastDeploy?.at ?? null },
    unreleased: row.unreleased,
    autoDeploy: row.freshness?.autoDeploy ?? null,
    releaseDue: row.releaseDue,
    releaseDueReasons: row.releaseDueReasons,
    ci: row.ci,
    qualityReview: row.qualityReview,
    doctor: row.doctor,
    health: row.health,
    logErrors: toLogErrorsAnswer(row.logErrors),
  };
}

/** What the project wrote for the owner about an entry (state schema 3 and later); null or empty when it wrote none. */
function toOwnerFields({ entry }: InboxRow) {
  return {
    title: entry.title ?? null,
    why: entry.why ?? null,
    what: entry.what ?? null,
    steps: entry.steps ?? [],
    answerMeanings: entry.answers ?? null,
    refs: entry.refs ?? [],
    origin: entry.origin ?? null,
  };
}

/** One inbox entry as the inbox screen shows it. */
export function toEntryAnswer(row: InboxRow) {
  return {
    project: row.projectName,
    id: row.entry.id,
    kind: row.entry.kind,
    text: row.entry.text,
    ...toOwnerFields(row),
    item: row.entry.item,
    // Every item of the entry, those of the other entries with the same step included; one answer settles them all.
    items: getEntryItems([row.entry, ...(row.sameSteps ?? [])]),
    sameSteps: (row.sameSteps ?? []).map((same) => same.id),
    source: row.entry.source,
    since: row.entry.since,
    ageDays: row.ageDays,
    answer: row.answer,
    previousAnswer: row.previousAnswer,
  };
}

function toHistoryAnswer(row: HistoryRow) {
  return {
    project: row.projectName,
    text: row.entryText,
    kind: row.entryKind,
    answer: row.answer,
    answeredBy: row.answeredBy,
    note: row.note,
    answeredAt: row.answeredAt.toISOString(),
    issueNumber: row.issueNumber,
    issueUrl: row.issueUrl,
    done: row.done,
  };
}

/** The month's CI cost as the Projects screen shows it (FR-18), with times as ISO text. */
function toCiUsageAnswer(usage: CiUsage) {
  return {
    ...usage,
    readAt: usage.readAt?.toISOString() ?? null,
    thresholds: usage.thresholds.map(({ usd, crossedAt }) => ({ usd, crossedAt: crossedAt?.toISOString() ?? null })),
  };
}

/** The overview: the month's CI cost, and the projects grouped by status, broken first, idle last. */
export function toOverviewAnswer(overview: Overview, ciUsage: CiUsage) {
  return {
    ciUsage: toCiUsageAnswer(ciUsage),
    projectCount: overview.groups.reduce((count, group) => count + group.rows.length, 0),
    groups: overview.groups.map((group) => ({ status: group.status, projects: group.rows.map(toProjectAnswer) })),
  };
}

/** The inbox: open entries oldest first, the unanswered count and the history, newest first. */
export function toInboxAnswer(inbox: Inbox) {
  return {
    unansweredCount: inbox.unansweredCount,
    entries: inbox.rows.map(toEntryAnswer),
    history: inbox.history.map(toHistoryAnswer),
  };
}

/** One project's detail: its overview row and its inbox entries. `project` is `owner/name`, any letter case. */
export function toProjectDetailAnswer(
  overview: Overview,
  inbox: Inbox,
  project: string,
): Result<{ readonly project: ReturnType<typeof toProjectAnswer>; readonly entries: ReturnType<typeof toEntryAnswer>[] }, ProjectLookupError> {
  const name = parseRepositoryName(project.trim());
  if (!name.ok) {
    return err("mcp.project_invalid");
  }
  const row = overview.groups.flatMap((group) => group.rows).find((candidate) => candidate.key === name.value.key);
  if (row === undefined) {
    return err("mcp.project_unknown");
  }
  return ok({
    project: toProjectAnswer(row),
    entries: inbox.rows.filter((entry) => entry.projectKey === row.key).map(toEntryAnswer),
  });
}
