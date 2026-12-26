// The contract COCKPIT reads: a watched project's `context/state.json`, schema version 2 to 5
// (`@softure-ai/skills`, skills/softure-doctor/references/state.schema.json). Version 3 adds `chat_language` and, per
// owner-queue entry, the owner fields (`title`, `why`, `what`, `steps`, `answers`, `refs`, `origin`); they are optional,
// absent in version 2. Version 4 adds `owner_queue_pending`: entries that wait for roadmap items still to be built
// (`after`), not for the owner yet; an older file reads as an empty list. Version 5 adds
// `release_pending` (merged items that wait for a release: status, no longer a `word` entry) and, per entry,
// `after_release`. Unknown keys are tolerated so a newer minor addition does not break the read; a missing required
// key or a wrong type is an invalid state.
import { err, ok, type Err, type Ok } from "@softure-ai/core";
import { z } from "zod";
import { stripComments } from "../../modules/strip-comments.ts";

const nullableString = z.string().nullable();

const roadmapItemSchema = z.object({
  id: z.string(),
  change_id: nullableString,
  outcome: nullableString,
  status: z.string(),
  stage: nullableString,
  since: nullableString,
  detail: nullableString,
  prerequisites: z.array(z.string()),
  mode: nullableString,
});

const queuedRoadmapSchema = z.object({
  slug: z.string(),
  title: nullableString,
  status: nullableString,
  path: z.string(),
  start_condition: nullableString,
  done: z.number().int(),
  total: z.number().int(),
  items: z.array(z.object({ id: z.string(), change_id: nullableString, outcome: nullableString, status: z.string() })),
});

export const ownerQueueEntrySchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["word", "decision", "step", "secret"]),
  source: z.string(),
  item: nullableString,
  since: nullableString,
  text: z.string(),
  // Version 3 owner fields, in the project's chat language; display only (`text` stays the entry's identity).
  title: z.string().optional(),
  why: z.string().optional(),
  what: z.string().optional(),
  steps: z.array(z.string()).optional(),
  answers: z
    .object({ yes: z.string().optional(), done: z.string().optional(), no: z.string().optional(), later: z.string().optional() })
    .optional(),
  refs: z.array(z.object({ label: z.string(), path: z.string().optional() })).optional(),
  origin: z.string().optional(),
  // Version 5: a step the owner can take only once a release carrying its items is out.
  after_release: z.boolean().optional(),
});

/** An owner entry that waits for roadmap items still to be merged (`after`) before it reaches the owner (version 4). */
export const pendingOwnerEntrySchema = ownerQueueEntrySchema.extend({
  after: z.array(z.string()).min(1),
});

export const projectStateSchema = z.object({
  schema_version: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  project: z.string(),
  mode: z.enum(["manual", "autonomous"]),
  main_branch: nullableString,
  updated_at: z.string(),
  active_roadmap: z
    .object({
      slug: nullableString,
      title: nullableString,
      status: nullableString,
      version: nullableString,
      path: z.string(),
      done: z.number().int(),
      total: z.number().int(),
      items: z.array(roadmapItemSchema),
    })
    .nullable(),
  queued: z.array(queuedRoadmapSchema),
  open_changes: z.array(
    z.object({
      change_id: z.string(),
      title: nullableString,
      status: nullableString,
      roadmap_item: nullableString,
      updated: nullableString,
      stage: nullableString,
    }),
  ),
  owner_queue: z.array(ownerQueueEntrySchema),
  owner_queue_pending: z.array(pendingOwnerEntrySchema).default([]),
  release_pending: z
    .object({ items: z.array(z.string()).min(1), since: nullableString, sources: z.array(z.string()) })
    .nullable()
    .optional(),
  last_release: z.object({ version: z.string(), date: nullableString, source: z.string() }).nullable(),
  chat_language: nullableString.optional(),
});

export type ProjectState = z.infer<typeof projectStateSchema>;
export type OwnerQueueEntry = z.infer<typeof ownerQueueEntrySchema>;
export type PendingOwnerEntry = z.infer<typeof pendingOwnerEntrySchema>;

export type StateReadError = "state.too_old" | "state.invalid";

/** At most this many contract mismatches are kept from one read: a broken file names its first problems, not all. */
export const MAX_STATE_MISMATCHES = 10;
/** Each kept mismatch is cut to this many characters: a path can carry a key from the project's own file. */
export const MAX_MISMATCH_LENGTH = 200;

/** A state that does not match the contract, with its first mismatches as `path: message` lines, in zod's order. */
export type StateInvalid = Err<"state.invalid"> & { readonly mismatches: readonly string[] };

export type ProjectStateParse = Ok<ProjectState> | Err<"state.too_old"> | StateInvalid;

/** A zod issue path as `a.b[3].c`; empty for the root. */
function formatIssuePath(path: readonly PropertyKey[]): string {
  return path.reduce<string>((text, key) => {
    if (typeof key === "number") {
      return `${text}[${String(key)}]`;
    }
    const name = typeof key === "symbol" ? (key.description ?? "") : key;
    return text === "" ? name : `${text}.${name}`;
  }, "");
}

function shorten(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= MAX_MISMATCH_LENGTH ? flat : `${flat.slice(0, MAX_MISMATCH_LENGTH - 1)}…`;
}

/** The first issues as `path: message` lines, each flattened to one line and cut to its cap. */
export function toMismatches(issues: readonly z.core.$ZodIssue[]): string[] {
  return issues.slice(0, MAX_STATE_MISMATCHES).map((issue) => {
    const path = formatIssuePath(issue.path);
    return shorten(path === "" ? issue.message : `${path}: ${issue.message}`);
  });
}

/**
 * Every text of the state without the project's HTML comments: whatever screen, tool or issue shows one, a marker for
 * agents is never in it. A text that holds nothing else stays as it is, so an entry is never blank.
 */
export function stripStateComments<T>(value: T): T {
  if (typeof value === "string") {
    // A string stays a string: the casts below only say that the shape is kept.
    return (stripComments(value) || value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((one: unknown) => stripStateComments(one)) as T;
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, stripStateComments(one)])) as T;
  }
  return value;
}

/**
 * Narrows a parsed `context/state.json` to version 2 to 5; version 1 is too old (no entry ids), anything else invalid, with
 * its first contract mismatches. Its texts come without HTML comments (`stripStateComments`). Callers that only need the code read `error`.
 */
export function parseProjectState(value: unknown): ProjectStateParse {
  if (typeof value === "object" && value !== null && "schema_version" in value && value.schema_version === 1) {
    return err("state.too_old");
  }
  const parsed = projectStateSchema.safeParse(value);
  return parsed.success ? ok(stripStateComments(parsed.data)) : { ...err("state.invalid"), mismatches: toMismatches(parsed.error.issues) };
}
