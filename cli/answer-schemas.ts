// The read tools' answers as the CLI reads them: the shapes of src/mcp/answers.ts, narrowed at the boundary.
import { z } from "zod";
import { ANSWERS } from "../src/inbox/answer-marker.ts";
import { unreleasedPackageSchema } from "../src/adapters/deploy/freshness-state.ts";
import { ownerQueueEntrySchema } from "../src/state/state-schema.ts";
import { BROKEN_REASONS, PROJECT_STATUSES } from "../src/status/project-status.ts";

const runSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("run"),
    result: z.enum(["passed", "failed", "cancelled", "running"]),
    url: z.string(),
    at: z.string(),
    // A server older than CT-7 leaves it out.
    pullRequest: z.object({ number: z.number().int(), url: z.string() }).nullable().optional().transform((value) => value ?? null),
  }),
  z.object({ kind: z.literal("none") }),
  z.object({ kind: z.literal("not_readable") }),
  z.object({ kind: z.literal("not_read") }),
]);

const doctorSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ok"), url: z.string().nullable() }),
  z.object({
    kind: z.literal("failing"),
    url: z.string().nullable(),
    codes: z.array(z.object({ code: z.string(), count: z.number() })).nullable(),
  }),
  z.object({ kind: z.literal("pending"), url: z.string().nullable() }),
  z.object({ kind: z.literal("missing") }),
  z.object({ kind: z.literal("not_readable") }),
  z.object({ kind: z.literal("not_read") }),
]);

const unreleasedSchema = z.object({
  prs: z.number().nullable(),
  isLowerBound: z.boolean(),
  items: z.number().nullable(),
  isItemsLowerBound: z.boolean(),
  packages: z.array(unreleasedPackageSchema).nullable(),
  daysSinceRelease: z.number().nullable(),
});

const projectSchema = z.object({
  project: z.string(),
  status: z.enum(PROJECT_STATUSES),
  brokenReasons: z.array(z.enum(BROKEN_REASONS)),
  read: z.object({ status: z.string(), at: z.string().nullable() }),
  numbers: z
    .object({
      activeRoadmap: z.object({ slug: z.string().nullable(), title: z.string().nullable(), done: z.number(), total: z.number() }).nullable(),
      queued: z.number(),
      openChanges: z.number(),
      waiting: z.number(),
      unanswered: z.number(),
      // An older server leaves it out.
      awaitingRelease: z.object({ items: z.array(z.string()), since: z.string().nullable(), ageDays: z.number().nullable() }).nullish(),
    })
    .nullable(),
  release: z.object({ version: z.string(), date: z.string().nullable(), source: z.enum(["release", "roadmap"]), lastDeployAt: z.string().nullish() }).nullable(),
  // A server older than RF-3 leaves the next four out; a reason this CLI does not know yet is kept as it is.
  unreleased: unreleasedSchema.nullish(),
  autoDeploy: z.boolean().nullish(),
  releaseDue: z.boolean().optional(),
  releaseDueReasons: z.array(z.string()).optional(),
  ci: runSchema,
  qualityReview: runSchema,
  doctor: doctorSchema,
});

const answerStateSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("open") }),
  z.object({ kind: z.literal("deferred"), issueNumber: z.number(), issueUrl: z.string().nullable() }),
  z.object({ kind: z.literal("sending"), answer: z.enum(ANSWERS) }),
  z.object({ kind: z.enum(["sent", "done"]), answer: z.enum(ANSWERS), issueNumber: z.number(), issueUrl: z.string() }),
]);

const entrySchema = z.object({
  project: z.string(),
  id: z.string(),
  kind: ownerQueueEntrySchema.shape.kind,
  text: z.string(),
  // The owner fields; optional, as an older server leaves them out.
  title: z.string().nullable().optional(),
  why: z.string().nullable().optional(),
  what: z.string().nullable().optional(),
  steps: z.array(z.string()).optional(),
  answerMeanings: ownerQueueEntrySchema.shape.answers.nullable(),
  refs: ownerQueueEntrySchema.shape.refs,
  origin: z.string().nullable().optional(),
  item: z.string().nullable(),
  // An older server leaves it out.
  items: z.array(z.string()).optional(),
  source: z.string(),
  since: z.string().nullable(),
  ageDays: z.number().nullable(),
  answer: answerStateSchema,
});

const historySchema = z.object({
  project: z.string(),
  text: z.string(),
  answer: z.enum(ANSWERS),
  note: z.string().nullable(),
  answeredAt: z.string(),
  issueNumber: z.number(),
  issueUrl: z.string(),
  done: z.boolean(),
});

export const overviewAnswerSchema = z.object({
  projectCount: z.number(),
  groups: z.array(z.object({ status: z.enum(PROJECT_STATUSES), projects: z.array(projectSchema) })),
});

export const inboxAnswerSchema = z.object({
  unansweredCount: z.number(),
  entries: z.array(entrySchema),
  history: z.array(historySchema),
});

export const projectDetailAnswerSchema = z.object({ project: projectSchema, entries: z.array(entrySchema) });

export type ProjectAnswer = z.infer<typeof projectSchema>;
export type EntryAnswer = z.infer<typeof entrySchema>;
export type OverviewAnswer = z.infer<typeof overviewAnswerSchema>;
export type InboxAnswer = z.infer<typeof inboxAnswerSchema>;
export type ProjectDetailAnswer = z.infer<typeof projectDetailAnswerSchema>;
