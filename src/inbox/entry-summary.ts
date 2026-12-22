// An owner entry's text split for the inbox's compact row and its detail dialog: a short title for the row, the full
// text without its repeated item ID, the roadmap it was carried over from, its actions as numbered steps when the text
// is a list of them, and the docs it cites. The text is the project's own line (state.json `owner_queue[].text`); a
// project on state schema version 3 also writes owner fields of its own (`title`, `why`, `what`, `steps`, `refs`,
// `origin`, SOFTURE/SKILLS#118), which win over what is derived from the text whenever they are present.
import type { OwnerQueueEntry } from "../state/state-schema.ts";

/** The owner fields a version 3 entry may carry; each one absent (or empty) falls back to the derived value. */
export type EntryOwnerFields = Pick<OwnerQueueEntry, "title" | "why" | "what" | "steps" | "refs" | "origin">;

/** A document the entry cites: its label, and its path when it names one. */
export interface EntryReference {
  readonly label: string;
  readonly path: string | null;
}

export interface EntrySummary {
  /** One short line for the row: the entry's first clause, or its opening words cut at a word. */
  readonly title: string;
  /** The whole text for the dialog, without the leading `**ID**:` and the trailing "(carried over from …)". */
  readonly body: string;
  /** The roadmap the entry was carried over from (`cockpit-v4`); null when the text does not say. */
  readonly origin: string | null;
  /** The text's actions in order, when it is a list of them (`;`, or two or more commas); null for prose. */
  readonly steps: readonly string[] | null;
  /** The trailing parenthesis that cites a file (`docs/deployment.md`, Owner steps 13); null when there is none. */
  readonly reference: string | null;
  /** What the entry unblocks and what waits without it (version 3 `why`); null when the project does not say. */
  readonly why: string | null;
  /** The documents the entry cites (version 3 `refs`); empty when the project lists none. */
  readonly refs: readonly EntryReference[];
}

/** A title longer than this is cut at a word and ends with "…". */
export const MAX_TITLE_LENGTH = 80;
/** A first clause shorter than this many words says too little to stand alone as the title. */
const MIN_CLAUSE_WORDS = 3;

// "Owner step:", "Owner check:" … name the line's category, not what to do.
const CATEGORY_LABEL_PATTERN = /^owner\s+(?:step|check|decision|word)s?\s*(?:\(after release\)\s*)?:\s*/i;
// The text comes from a watched repository, at any length: no pattern here starts with an unbounded run, which would
// take time quadratic in the text.
// A trailing parenthesis; it cites a document when it names a path or a markdown file.
const TRAILING_NOTE_PATTERN = /\(([^()]*)\)\s*\.?$/;
// Words that only join one step to the next.
const STEP_JOINER_PATTERN = /^(?:and\s+then|and|then)\s+/i;

const ORIGIN_PATTERN = /\(carried over from ([^()]+)\)$/;
// `**CT-10**:`, `**CMP-21** (optional):`, `CT-10:` at the start of the text.
const ITEM_PREFIX_PATTERN = /^(?:\*\*([^*]+)\*\*|([A-Z][A-Z0-9]*-\d+))(\s*\([^)]*\))?\s*:\s*/;

function stripItemPrefix(text: string, item: string | null): { readonly text: string; readonly qualifier: string } {
  const match = ITEM_PREFIX_PATTERN.exec(text);
  const named = match?.[1] ?? match?.[2];
  if (match === null || named === undefined || (item !== null && named.trim() !== item)) {
    return { text, qualifier: "" };
  }
  return { text: text.slice(match[0].length), qualifier: match[3]?.trim() ?? "" };
}

/** The text up to its first `:`, `;` or `,` that sits outside a code span; null when there is none. */
function getFirstClause(text: string): string | null {
  let isInCode = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === "`") {
      isInCode = !isInCode;
    } else if (!isInCode && (character === ":" || character === ";" || character === ",")) {
      return text.slice(0, index);
    }
  }
  return null;
}

/** The text split at its `;` (or, without one, at its commas when there are two or more), outside code spans and parentheses. */
function splitTopLevel(text: string): readonly string[] {
  const semicolons: number[] = [];
  const commas: number[] = [];
  let isInCode = false;
  let depth = 0;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === "`") {
      isInCode = !isInCode;
    } else if (!isInCode && character === "(") {
      depth += 1;
    } else if (!isInCode && character === ")") {
      depth = Math.max(0, depth - 1);
    } else if (!isInCode && depth === 0 && character === ";") {
      semicolons.push(index);
    } else if (!isInCode && depth === 0 && character === ",") {
      commas.push(index);
    }
  }
  const cuts = semicolons.length > 0 ? semicolons : commas.length >= 2 ? commas : [];
  const parts: string[] = [];
  let start = 0;
  for (const cut of cuts) {
    parts.push(text.slice(start, cut));
    start = cut + 1;
  }
  parts.push(text.slice(start));
  return parts;
}

function getSteps(text: string): readonly string[] | null {
  const steps = splitTopLevel(text)
    .map((part) => capitalize(part.trim().replace(STEP_JOINER_PATTERN, "").replace(/\.$/, "").trim()))
    .filter((step) => step !== "");
  return steps.length >= 2 ? steps : null;
}

function cutAtWord(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  const cut = text.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLength / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => word !== "").length;
}

function getOwnText(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function getOwnSteps(steps: readonly string[] | undefined): readonly string[] | null {
  const own = (steps ?? []).map((step) => step.trim()).filter((step) => step !== "");
  return own.length === 0 ? null : own;
}

export function getEntrySummary(text: string, item: string | null, fields: EntryOwnerFields = {}): EntrySummary {
  const derived = deriveEntrySummary(text, item);
  const title = getOwnText(fields.title);
  return {
    title: title === null ? derived.title : cutAtWord(title, MAX_TITLE_LENGTH),
    body: getOwnText(fields.what) ?? derived.body,
    origin: getOwnText(fields.origin) ?? derived.origin,
    steps: getOwnSteps(fields.steps) ?? (getOwnText(fields.what) === null ? derived.steps : null),
    reference: derived.reference,
    why: getOwnText(fields.why),
    refs: (fields.refs ?? [])
      .filter((ref) => ref.label.trim() !== "")
      .map((ref) => ({ label: ref.label.trim(), path: getOwnText(ref.path) })),
  };
}

/** The text without `(<item>)` at its end, also before a full stop. Compared as text: an item id has no length limit, a pattern does. */
function stripTrailingItem(text: string, item: string): string {
  const trimmed = text.trimEnd();
  const sentence = trimmed.endsWith(".") ? trimmed.slice(0, -1).trimEnd() : trimmed;
  const suffix = `(${item})`;
  return sentence.endsWith(suffix) ? sentence.slice(0, -suffix.length).trimEnd() : trimmed;
}

const TRAILING_IDS_PATTERN = /\(([^()]*)\)\s?\.?$/;
const LISTED_ID_PATTERN = /^\*{0,2}([A-Z][A-Z0-9]*-\d+)\*{0,2}$/;

/** The items a text lists in parentheses at its end (`… (AL-1, AL-2)`), two or more, and the text without the list. */
export function splitTrailingItems(text: string): { readonly text: string; readonly items: readonly string[] } {
  const match = TRAILING_IDS_PATTERN.exec(text.trimEnd());
  const items = (match?.[1] ?? "").split(",").map((part) => LISTED_ID_PATTERN.exec(part.trim())?.[1]);
  const ids = items.filter((id): id is string => id !== undefined);
  return match === null || ids.length < 2 || ids.length !== items.length ? { text, items: [] } : { text: text.slice(0, match.index).trimEnd(), items: ids };
}

/** The action an entry's text names: without its item prefix, its category label and the items listed at its end. */
export function getActionText(text: string, item: string | null): string {
  const unlabelled = stripItemPrefix(text.trim(), item).text.replace(CATEGORY_LABEL_PATTERN, "");
  const unlisted = splitTrailingItems(unlabelled).text;
  return item === null ? unlisted : stripTrailingItem(unlisted, item);
}

function deriveEntrySummary(text: string, item: string | null): Omit<EntrySummary, "why" | "refs"> {
  const trimmed = text.trim();
  const originMatch = ORIGIN_PATTERN.exec(trimmed);
  const withoutOrigin = originMatch === null ? trimmed : trimmed.slice(0, originMatch.index).trimEnd();
  const { text: prefixless, qualifier } = stripItemPrefix(withoutOrigin, item);
  const unlabelled = splitTrailingItems(prefixless.replace(CATEGORY_LABEL_PATTERN, "")).text;
  // The item named again at the end (`… (RMA-5)`, also before a full stop) is on the row already.
  const withoutItem = item === null ? unlabelled : stripTrailingItem(unlabelled, item);
  const noteMatch = TRAILING_NOTE_PATTERN.exec(withoutItem);
  const referenceMatch = noteMatch !== null && /\/|\.md/.test(noteMatch[1] ?? "") ? noteMatch : null;
  const body = referenceMatch === null ? withoutItem : withoutItem.slice(0, referenceMatch.index).trimEnd();
  const clause = getFirstClause(body)?.trim() ?? null;
  const isClauseTitle = clause !== null && countWords(clause) >= MIN_CLAUSE_WORDS;
  const base = isClauseTitle ? clause : body;
  const title = cutAtWord(capitalize(qualifier === "" ? base : `${base} ${qualifier}`), MAX_TITLE_LENGTH);
  return {
    title: title === "" ? trimmed : title,
    body: capitalize(body === "" ? trimmed : body),
    origin: originMatch?.[1]?.trim() ?? null,
    steps: getSteps(isClauseTitle ? body.slice(clause.length + 1) : body),
    reference: referenceMatch?.[1]?.trim() ?? null,
  };
}
