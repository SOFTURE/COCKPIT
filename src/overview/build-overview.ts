// The overview (FR-7): one row per watched project with its status (FR-8) and the numbers behind it, as
// `npx --no softure-skills portfolio --json` reports them (last release from the forge first, the doctor from its
// `context-doctor` check run). The rows come in status order, then by name, each with its project group (CT-32); the
// status groups stay for the MCP answers and the CLI.
import { z } from "zod";
import type { StoredAdapterRead } from "../../modules/adapters/reads.ts";
import type { StoredForgeFacts } from "../../modules/overview/facts.ts";
import type { ProjectRead, ReadStatus } from "../../modules/projects/reads.ts";
import { getHealthView, type HealthView } from "../adapters/observability/health-view.ts";
import { getLogErrorsView, type LogErrorsView } from "../adapters/log-errors/log-errors-view.ts";
import type { StoredRoutine } from "../../modules/projects/routines.ts";
import { getProjectWake, type ProjectWake } from "../routines/wake-view.ts";
import type { DoctorResult } from "../doctor/read-doctor.ts";
import { findContextDrift, type ContextDrift } from "../drift/find-context-drift.ts";
import type { RunResult } from "../forge/runs.ts";
import { getProjectStatus, PROJECT_STATUSES, type BrokenReason, type ProjectStatus } from "../status/project-status.ts";
import { getActionableEntries } from "../state/owner-entries.ts";
import { getAwaitingRelease, getDeployedAt, isStateReleased, type AwaitingRelease } from "../state/release-status.ts";
import { getAgeDays, isWaitingRow, toLocalDate, type InboxRow } from "../inbox/build-inbox.ts";
import { countDropped } from "../roadmap/summarize-roadmap.ts";
import { getReleaseFreshness } from "../adapters/deploy/deploy-view.ts";
import type { ReleaseFreshness } from "../adapters/deploy/freshness-state.ts";
import { getUnreleasedView, type UnreleasedView } from "../adapters/deploy/unreleased-view.ts";
import { getReleaseDue, type ReleaseDueReason } from "./release-due.ts";

export interface OverviewRelease {
  readonly version: string;
  readonly date: string | null;
  /** `release` from the forge, `roadmap` from the state a closed roadmap recorded (portfolio's labels). */
  readonly source: "release" | "roadmap";
}

/** The pull request a CI result comes from, when the main branch has no CI run of its own (CT-7). */
export interface OverviewRunPullRequest {
  readonly number: number;
  readonly url: string;
}

export type OverviewRun =
  | {
      readonly kind: "run";
      readonly result: RunResult;
      readonly url: string;
      readonly at: string;
      /** Null for a run on the main branch. */
      readonly pullRequest: OverviewRunPullRequest | null;
    }
  | { readonly kind: "none" }
  | { readonly kind: "not_readable" }
  | { readonly kind: "not_read" };

export type OverviewDoctor = DoctorResult | { readonly kind: "not_readable" } | { readonly kind: "not_read" };

export interface OverviewRow {
  readonly key: string;
  readonly fullName: string;
  /** The owner's group of the project (CT-30); null for No group. */
  readonly groupId: number | null;
  readonly status: ProjectStatus;
  readonly brokenReasons: readonly BrokenReason[];
  readonly readStatus: ReadStatus | "never";
  readonly readAt: Date | null;
  /** Null when the project has no state read yet. */
  readonly numbers: OverviewNumbers | null;
  readonly release: OverviewRelease | null;
  readonly ci: OverviewRun;
  readonly qualityReview: OverviewRun;
  readonly doctor: OverviewDoctor;
  /** Health from the project's observability backend (FR-17); `none` when it has no such source. */
  readonly health: HealthView;
  /** The project's log errors of the last 24 hours (GH-4); shown and answered, never a health signal. */
  readonly logErrors: LogErrorsView;
  /** Whether COCKPIT wakes the project on its own (CT-10), from the project's routines and their last calls. */
  readonly wake: ProjectWake;
  /** The context's drift against the forge (CT-3); empty when the context is settled. */
  readonly drift: readonly ContextDrift[];
  /** When the release in production was published (`getDeployedAt`); null when not known. */
  readonly deployedAt: string | null;
  /** How fresh the last release is (RF-1); null when no scan could read it. */
  readonly freshness: ReleaseFreshness | null;
  /** What waits for the next release; null when unknown or without a published release. */
  readonly unreleased: UnreleasedView | null;
  /** Whether a release is worth ordering (RF-2): information beside the status, never part of it. */
  readonly releaseDue: boolean;
  /** Why it is worth ordering soon; empty while it is not due. */
  readonly releaseDueReasons: readonly ReleaseDueReason[];
}

export interface OverviewAwaitingRelease extends AwaitingRelease {
  /** Whole days since the first of the items started to wait; null when the state does not say. */
  readonly ageDays: number | null;
}

export interface OverviewNumbers {
  /** Null when the project has no active roadmap. */
  readonly activeRoadmap: { readonly slug: string | null; readonly title: string | null; readonly done: number; readonly total: number } | null;
  readonly queued: number;
  readonly openChanges: number;
  /** The entries the inbox lists for the project, answered ones included. */
  readonly waiting: number;
  readonly unanswered: number;
  /** Work merged and not in a deployed release yet: status, never an entry to answer; null when there is none. */
  readonly awaitingRelease: OverviewAwaitingRelease | null;
}

export interface OverviewGroup {
  readonly status: ProjectStatus;
  readonly rows: readonly OverviewRow[];
}

export interface Overview {
  /** Every row, in status order (as `PROJECT_STATUSES` orders them), then by name. */
  readonly rows: readonly OverviewRow[];
  /** The rows split by status, for the MCP answers and the CLI. */
  readonly groups: readonly OverviewGroup[];
  readonly statusByKey: ReadonlyMap<string, ProjectStatus>;
}

export interface OverviewProject {
  readonly key: string;
  readonly fullName: string;
  /** The project's group; absent or null for No group. */
  readonly groupId?: number | null;
}

export interface BuildOverviewInput {
  readonly projects: readonly OverviewProject[];
  readonly reads: readonly ProjectRead[];
  readonly facts: readonly StoredForgeFacts[];
  /** What the optional adapters last read (FR-17); none when no adapter ran. */
  readonly adapterReads?: readonly StoredAdapterRead[];
  /** COCKPIT's routines of every project (CT-10). */
  readonly routines?: readonly StoredRoutine[];
  /** Unanswered owner-queue entries per project key, as the inbox counts them. */
  readonly unansweredByKey: ReadonlyMap<string, number>;
  /** The entries the inbox lists per project key; left out, they are counted from each state. */
  readonly listedByKey?: ReadonlyMap<string, number>;
  readonly now: Date;
  /** The zone whose days `awaitingRelease` counts; UTC when left out. */
  readonly timeZone?: string;
  /** After how many days a release with unreleased changes is due; the default when left out. */
  readonly releaseDueDays?: number;
}

// The stored state was valid when written; it is read defensively all the same.
const storedStateSchema = z.object({
  updated_at: z.string(),
  active_roadmap: z.object({ slug: z.string().nullable(), title: z.string().nullable(), done: z.number(), total: z.number(), items: z.array(z.object({ status: z.string() })).default([]) }).nullable(),
  queued: z.array(z.unknown()),
  open_changes: z.array(z.unknown()),
  owner_queue: z.array(z.unknown()),
  last_release: z.object({ version: z.string(), date: z.string().nullable() }).nullable(),
});
type StoredState = z.infer<typeof storedStateSchema>;

const storedReleaseSchema = z.object({ version: z.string(), date: z.string().nullable() });
const storedRunSchema = z.object({
  result: z.enum(["passed", "failed", "cancelled", "running"]),
  url: z.string(),
  at: z.string(),
  // Absent in rows stored before CT-7.
  pullRequest: z.object({ number: z.number().int(), url: z.string() }).nullable().optional(),
});
const storedDoctorSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ok"), url: z.string().nullable() }),
  z.object({
    kind: z.literal("failing"),
    url: z.string().nullable(),
    codes: z.array(z.object({ code: z.string(), count: z.number().int().positive() })).nullable(),
  }),
  z.object({ kind: z.literal("pending"), url: z.string().nullable() }),
  z.object({ kind: z.literal("missing") }),
]);

function toRelease(facts: StoredForgeFacts | undefined, state: StoredState | null): OverviewRelease | null {
  const forge = storedReleaseSchema.safeParse(facts?.release);
  if (forge.success) {
    return { ...forge.data, source: "release" };
  }
  return state?.last_release ? { ...state.last_release, source: "roadmap" } : null;
}

function toRun(facts: StoredForgeFacts | undefined, stored: unknown): OverviewRun {
  if (facts === undefined) {
    return { kind: "not_read" };
  }
  const run = storedRunSchema.safeParse(stored);
  if (run.success) {
    const { pullRequest, ...rest } = run.data;
    return { kind: "run", ...rest, pullRequest: pullRequest ?? null };
  }
  if (facts.runsStatus === "not_readable") {
    return { kind: "not_readable" };
  }
  return facts.runsStatus === "ok" ? { kind: "none" } : { kind: "not_read" };
}

function toDoctor(facts: StoredForgeFacts | undefined): OverviewDoctor {
  if (facts === undefined) {
    return { kind: "not_read" };
  }
  const doctor = storedDoctorSchema.safeParse(facts.doctor);
  if (doctor.success) {
    return doctor.data;
  }
  return facts.doctorStatus === "not_readable" ? { kind: "not_readable" } : { kind: "not_read" };
}

function toNumbers(state: StoredState, counts: Pick<OverviewNumbers, "waiting" | "unanswered" | "awaitingRelease">): OverviewNumbers {
  const roadmap = state.active_roadmap;
  return {
    activeRoadmap: roadmap === null ? null : { slug: roadmap.slug, title: roadmap.title, done: roadmap.done, total: roadmap.total },
    queued: state.queued.length,
    openChanges: state.open_changes.length,
    ...counts,
  };
}

function hasOpenWork(state: StoredState): boolean {
  const roadmap = state.active_roadmap;
  return (roadmap !== null && roadmap.done + countDropped(roadmap.items) < roadmap.total) || state.open_changes.length > 0;
}

function toDate(value: string): Date | null {
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time);
}

function buildRow(input: BuildOverviewInput, project: OverviewProject, read: ProjectRead | undefined, facts: StoredForgeFacts | undefined): OverviewRow {
  const parsed = storedStateSchema.safeParse(read?.state);
  const state = parsed.success ? parsed.data : null;
  const deployedAt = getDeployedAt(facts?.release, input.adapterReads ?? [], project.key);
  const awaiting = isStateReleased(read?.state, deployedAt) ? null : getAwaitingRelease(read?.state);
  const numbers =
    state === null
      ? null
      : toNumbers(state, {
          waiting: input.listedByKey === undefined ? getActionableEntries(read?.state, deployedAt).length : (input.listedByKey.get(project.key) ?? 0),
          unanswered: input.unansweredByKey.get(project.key) ?? 0,
          awaitingRelease: awaiting === null ? null : { ...awaiting, ageDays: getAgeDays(awaiting.since, toLocalDate(input.now, input.timeZone ?? "UTC")) },
        });
  const freshness = getReleaseFreshness(input.adapterReads ?? [], project.key);
  const ci = toRun(facts, facts?.ciRun);
  const doctor = toDoctor(facts);
  const health = getHealthView(input.adapterReads ?? [], project.key);
  const { status, brokenReasons } = getProjectStatus(
    {
      // A project not read yet has no failed read to report: only a read that happened can make the state unreadable.
      isStateRead: read === undefined || (read.status === "ok" && state !== null),
      hasCiFailed: ci.kind === "run" && ci.result === "failed",
      hasDoctorFailed: doctor.kind === "failing",
      isUnhealthy: health.kind === "unhealthy",
      unansweredCount: numbers?.unanswered ?? 0,
      hasOpenWork: state !== null && hasOpenWork(state),
      stateUpdatedAt: state === null ? null : toDate(state.updated_at),
    },
    input.now,
  );
  return {
    key: project.key,
    fullName: project.fullName,
    groupId: project.groupId ?? null,
    status,
    brokenReasons,
    readStatus: read?.status ?? "never",
    readAt: read?.readAt ?? null,
    numbers,
    release: toRelease(facts, state),
    ci,
    qualityReview: toRun(facts, facts?.qualityReviewRun),
    doctor,
    health,
    logErrors: getLogErrorsView(input.adapterReads ?? [], project.key),
    wake: getProjectWake(input.routines ?? [], project.key),
    drift: findContextDrift({ state: read?.state, release: facts?.release }),
    deployedAt,
    freshness,
    unreleased: getUnreleasedView(freshness, input.now),
    ...getReleaseDue(freshness, input.now, input.releaseDueDays),
  };
}

export function buildOverview(input: BuildOverviewInput): Overview {
  const readsByKey = new Map(input.reads.map((read) => [read.key, read]));
  const factsByKey = new Map(input.facts.map((facts) => [facts.key, facts]));
  const rows = input.projects
    .map((project) => buildRow(input, project, readsByKey.get(project.key), factsByKey.get(project.key)))
    .sort(
      (left, right) => PROJECT_STATUSES.indexOf(left.status) - PROJECT_STATUSES.indexOf(right.status) || left.fullName.localeCompare(right.fullName),
    );
  const groups = PROJECT_STATUSES.map((status) => ({ status, rows: rows.filter((row) => row.status === status) })).filter(
    (group) => group.rows.length > 0,
  );
  return { rows, groups, statusByKey: new Map(rows.map((row) => [row.key, row.status])) };
}

/** The rows the inbox lists per project key, whatever their answer. */
export function countListedByProject(rows: readonly Pick<InboxRow, "projectKey">[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { projectKey } of rows) {
    counts.set(projectKey, (counts.get(projectKey) ?? 0) + 1);
  }
  return counts;
}

/** Unanswered entries per project key, from the inbox's rows. */
export function countUnansweredByProject(rows: readonly Pick<InboxRow, "projectKey" | "answer">[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (isWaitingRow(row)) {
      counts.set(row.projectKey, (counts.get(row.projectKey) ?? 0) + 1);
    }
  }
  return counts;
}
