// Reads a roadmap file as `softure-roadmap` writes it (WORKFLOW §5): the frontmatter, the title, the run-wide orders,
// the at-a-glance table (the contract `context_state.py` parses) and the item blocks (`### ID: title` with
// `- **Field:** value` lines), plus the checkboxes of its owner sections. Tolerant: a part it does not find is empty.
import { stripCodeSpan } from "../../modules/strip-code-span.ts";
import { stripComments } from "../../modules/strip-comments.ts";

export interface RoadmapOrder {
  readonly label: string;
  /** The label's trailing parenthetical without its parentheses (`Mode: owner` in "Owner at the keyboard (`Mode: owner`)"), or null. */
  readonly note: string | null;
  readonly text: string;
}

export interface RoadmapRow {
  readonly id: string;
  readonly changeId: string | null;
  readonly outcome: string | null;
  readonly prerequisites: readonly string[];
  readonly mode: string | null;
  readonly status: RoadmapStatus;
}

export interface RoadmapStatus {
  /** The status keyword (`ready`, `in_progress`, `done`, ...); `unknown` when the cell is empty. */
  readonly keyword: string;
  /** The text in the trailing parentheses, if any. */
  readonly detail: string | null;
}

export interface RoadmapField {
  readonly label: string;
  /** The text after the label, continuation lines joined; empty when the field is only a list. */
  readonly text: string;
  /** The nested `- ` lines under the field. */
  readonly list: readonly string[];
}

export interface RoadmapItemBlock {
  readonly id: string;
  readonly title: string;
  readonly fields: readonly RoadmapField[];
}

export interface RoadmapCheck {
  readonly section: string;
  readonly text: string;
  readonly isDone: boolean;
}

export interface ParsedRoadmap {
  readonly frontmatter: Readonly<Record<string, string | null>>;
  readonly title: string | null;
  /** The roadmap's `Goal` paragraphs (`**Goal (…).** text`, or the text under `## Goal`), joined; null when none. */
  readonly goal: string | null;
  readonly orders: readonly RoadmapOrder[];
  readonly rows: readonly RoadmapRow[];
  /** The file holds the at-a-glance table with no row under it: a valid roadmap without items. */
  readonly hasEmptyTable: boolean;
  readonly items: readonly RoadmapItemBlock[];
  readonly checks: readonly RoadmapCheck[];
}

const ROW_RE = /^\|\s*\*\*([A-Z]+-\d+)\*\*\s*\|/;
const ID_RE = /\b[A-Z]+-\d+\b/g;
const STATUS_RE = /^(proposed|ready_to_merge|ready|blocked|in_progress|done_code|done|dropped|carried)\b/;
const ITEM_HEADING_RE = /^###\s+\*{0,2}([A-Z]+-\d+)\*{0,2}\s*[:.\-–]\s*(.+)$/;
const FIELD_RE = /^- \*\*(.+?):\*\*\s*(.*)$/;
const SUB_ITEM_RE = /^\s+[-*] (.+)$/;
const CHECKBOX_RE = /^\s*- \[([ xX])\] (.+)$/;
/** The start of a list item, which ends the wrapped lines before it (`LIST_ITEM_RE` of context_state.py). */
const LIST_ITEM_RE = /^\s*(?:[-*+]|\d+[.)])\s/;
const ORDER_LINE_RE = /^>\s*-\s*(.+)$/;
const GOAL_LABEL_RE = /^\*\*Goal\b[^*]*\*\*\s*/;

/**
 * The text split at its first `(` when it ends with `)`; null otherwise. Plain searches, not a pattern: a roadmap line
 * has no length limit, and `(.+?)\s*\((.+)\)$` takes time quadratic in it.
 */
function splitTrailingNote(text: string): { readonly before: string; readonly note: string } | null {
  const open = text.indexOf("(");
  return open === -1 || !text.endsWith(")") ? null : { before: text.slice(0, open).trim(), note: text.slice(open + 1, -1).trim() };
}

/** The sections whose checkboxes are the owner's open steps and decisions. */
export const CHECK_SECTIONS = ["Before the next release", "Owner decisions and checks"] as const;

function stripQuotes(value: string): string {
  return value.length >= 2 && value[0] === value.at(-1) && (value[0] === '"' || value[0] === "'") ? value.slice(1, -1) : value;
}

function parseFrontmatter(text: string): Record<string, string | null> {
  const match = /^---\n([\s\S]*?)\n---/.exec(text);
  const fields: Record<string, string | null> = {};
  if (match === null) {
    return fields;
  }
  for (const line of (match[1] ?? "").split("\n")) {
    const pair = /^([A-Za-z_][\w-]*):(.*)$/.exec(line);
    if (pair === null) {
      continue;
    }
    const value = stripQuotes((pair[2] ?? "").trim());
    fields[pair[1] ?? ""] = value === "" || value === "null" || value === "~" ? null : value;
  }
  return fields;
}

function splitCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

/** `**in_progress** (plan, since 2026-10-01)` -> keyword and the text in the trailing parentheses. */
export function parseStatus(raw: string): RoadmapStatus {
  const text = raw.replaceAll("**", "").trim();
  const keyword = STATUS_RE.exec(text)?.[1] ?? (text === "" ? "unknown" : (text.split(" ")[0] ?? "unknown"));
  const detail = splitTrailingNote(text)?.note ?? "";
  return { keyword, detail: detail === "" ? null : detail };
}

function emptyToNull(value: string | undefined): string | null {
  const trimmed = stripCodeSpan(stripComments(value ?? "").trim()).trim();
  return trimmed === "" || trimmed === "—" || trimmed === "-" ? null : trimmed;
}

function parseRows(lines: readonly string[]): RoadmapRow[] {
  const rows: RoadmapRow[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const id = ROW_RE.exec(line)?.[1];
    if (id === undefined || seen.has(id)) {
      continue;
    }
    const cells = splitCells(line);
    if (cells.length < 3) {
      continue;
    }
    seen.add(id);
    rows.push({
      id,
      changeId: emptyToNull(cells[1]),
      outcome: cells.length > 3 ? emptyToNull(cells[2]) : null,
      prerequisites: cells.length > 4 ? (cells[3]?.match(ID_RE) ?? []) : [],
      mode: cells.length > 5 ? emptyToNull(cells[4]) : null,
      status: parseStatus(stripComments(cells.at(-1) ?? "")),
    });
  }
  return rows;
}

function isTableHeader(line: string): boolean {
  if (!line.startsWith("|")) {
    return false;
  }
  const cells = splitCells(line);
  return cells[0] === "ID" && cells.at(-1) === "Status";
}

function isTableSeparator(line: string): boolean {
  return line.startsWith("|") && splitCells(line).every((cell) => /^:?-+:?$/.test(cell));
}

/** True when the at-a-glance header and its separator have no table line after them; a row that cannot be read counts as one. */
function hasTableWithoutRows(lines: readonly string[]): boolean {
  const header = lines.findIndex(isTableHeader);
  if (header === -1 || !isTableSeparator(lines[header + 1] ?? "")) {
    return false;
  }
  const next = lines.slice(header + 2).find((line) => line.trim() !== "");
  return next === undefined || !next.trimStart().startsWith("|");
}

interface FieldDraft {
  label: string;
  text: string;
  list: string[];
}

interface BlockDraft {
  id: string;
  title: string;
  fields: FieldDraft[];
}

function parseItemBlocks(lines: readonly string[]): RoadmapItemBlock[] {
  const blocks: BlockDraft[] = [];
  let block: BlockDraft | null = null;
  for (const line of lines) {
    const heading = ITEM_HEADING_RE.exec(line);
    if (heading !== null) {
      block = { id: heading[1] ?? "", title: stripComments(heading[2] ?? ""), fields: [] };
      blocks.push(block);
      continue;
    }
    if (block === null) {
      continue;
    }
    if (line.startsWith("#")) {
      block = null;
      continue;
    }
    const field = FIELD_RE.exec(line);
    if (field !== null) {
      block.fields.push({ label: (field[1] ?? "").trim(), text: (field[2] ?? "").trim(), list: [] });
      continue;
    }
    const last = block.fields.at(-1);
    if (last === undefined || line.trim() === "" || !/^\s/.test(line)) {
      continue;
    }
    const sub = SUB_ITEM_RE.exec(line);
    if (sub !== null) {
      last.list.push((sub[1] ?? "").trim());
    } else if (last.list.length > 0) {
      last.list[last.list.length - 1] = `${last.list.at(-1) ?? ""} ${line.trim()}`;
    } else {
      last.text = last.text === "" ? line.trim() : `${last.text} ${line.trim()}`;
    }
  }
  return blocks.map((draft) => ({
    ...draft,
    fields: draft.fields.map((field) => ({ label: field.label, text: stripComments(field.text), list: field.list.map(stripComments).filter((entry) => entry !== "") })),
  }));
}

function parseChecks(lines: readonly string[]): RoadmapCheck[] {
  const checks: { section: string; text: string; isDone: boolean }[] = [];
  let section: string | null = null;
  // The checkbox whose wrapped lines may follow; its sub-list (`- title:` …) ends it.
  let wrapped: { text: string } | null = null;
  for (const line of lines) {
    if (line.startsWith("## ")) {
      const heading = line.slice(3).trim();
      section = (CHECK_SECTIONS as readonly string[]).includes(heading) ? heading : null;
      wrapped = null;
      continue;
    }
    const box = section === null ? null : CHECKBOX_RE.exec(line);
    if (section !== null && box !== null) {
      const check = { section, text: box[2] ?? "", isDone: box[1] !== " " };
      checks.push(check);
      wrapped = check;
    } else if (wrapped !== null && /^\s+\S/.test(line) && !LIST_ITEM_RE.test(line)) {
      wrapped.text = `${wrapped.text} ${line.trim()}`;
    } else {
      wrapped = null;
    }
  }
  return checks.map((check) => ({ ...check, text: stripComments(check.text) }));
}

/** The index of the first colon outside inline code (`…`), or -1. */
function findLabelColon(text: string): number {
  let isInCode = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === "`") {
      isInCode = !isInCode;
    } else if (char === ":" && !isInCode) {
      return index;
    }
  }
  return -1;
}

/** One `> - label: text` order line, split at the first colon outside code; null for any other line. */
export function parseOrder(line: string): RoadmapOrder | null {
  const raw = ORDER_LINE_RE.exec(line)?.[1];
  if (raw === undefined) {
    return null;
  }
  // First of all, because a `<!-- language: pl -->` before the label has a colon of its own.
  const body = stripComments(raw);
  const colon = findLabelColon(body);
  if (colon <= 0) {
    return null;
  }
  const text = body.slice(colon + 1).trim();
  if (text === "") {
    return null;
  }
  const rawLabel = body.slice(0, colon).trim();
  const withNote = splitTrailingNote(rawLabel);
  return withNote === null || withNote.before === "" || withNote.note === ""
    ? { label: rawLabel, note: null, text }
    : { label: withNote.before, note: withNote.note, text };
}

/** The run-wide order lines, each with the quoted lines it wraps onto (`>   …`) up to the next list item. */
function joinOrderLines(lines: readonly string[]): string[] {
  const orders: string[][] = [];
  let open: string[] | null = null;
  for (const line of lines) {
    if (ORDER_LINE_RE.test(line)) {
      open = [line.trimEnd()];
      orders.push(open);
    } else if (open !== null && /^>\s+\S/.test(line) && !LIST_ITEM_RE.test(line.slice(1))) {
      open.push(line.slice(1).trim());
    } else {
      open = null;
    }
  }
  return orders.map((parts) => parts.join(" "));
}

/** The paragraph that starts at `start`: its lines up to a blank line, a heading or a list, and the index after it. */
function readParagraph(lines: readonly string[], start: number): { readonly text: string; readonly end: number } {
  const parts: string[] = [];
  let index = start;
  for (; index < lines.length; index += 1) {
    const line = (lines[index] ?? "").trim();
    if (line === "" || (index > start && /^(#|- |\* |>|\|)/.test(line))) {
      break;
    }
    parts.push(line);
  }
  return { text: parts.join(" "), end: index };
}

/** Each line is read once: a paragraph taken as a goal is not searched for another. */
function parseGoal(lines: readonly string[]): string | null {
  const goals: string[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? "";
    const isLabel = GOAL_LABEL_RE.test(line);
    let start = index;
    if (!isLabel) {
      index += 1;
      if (!/^##\s+Goal\s*$/.test(line)) {
        continue;
      }
      while (index < lines.length && (lines[index] ?? "").trim() === "") {
        index += 1;
      }
      if (index === lines.length || (lines[index] ?? "").startsWith("#")) {
        continue;
      }
      start = index;
    }
    const paragraph = readParagraph(lines, start);
    goals.push(isLabel ? paragraph.text.replace(GOAL_LABEL_RE, "") : paragraph.text);
    index = Math.max(paragraph.end, start + 1);
  }
  const text = goals.map(stripComments).filter((goal) => goal !== "");
  return text.length === 0 ? null : text.join("\n\n");
}

export function parseRoadmap(markdown: string): ParsedRoadmap {
  // Every line terminator `.` stops at is a line break here, so no pattern below retries across one inside a line.
  const text = markdown.replace(/\r\n|[\r\u2028\u2029]/g, "\n");
  const lines = text.split("\n");
  const titleLine = lines.find((line) => line.startsWith("# "));
  const orders = joinOrderLines(lines).flatMap((line) => {
    const order = parseOrder(line);
    return order === null ? [] : [order];
  });
  return {
    frontmatter: parseFrontmatter(text),
    title: titleLine === undefined ? null : stripComments(titleLine.slice(2)),
    goal: parseGoal(lines),
    orders,
    rows: parseRows(lines),
    hasEmptyTable: hasTableWithoutRows(lines),
    items: parseItemBlocks(lines),
    checks: parseChecks(lines),
  };
}
