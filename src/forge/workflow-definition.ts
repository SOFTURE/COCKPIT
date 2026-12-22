// What a workflow file declares for a dispatch (WD-2): whether its `on:` takes `workflow_dispatch`, and the typed inputs
// it declares. Pure: the text comes from a watched repository, so anything this cannot read for sure makes the
// definition `invalid` rather than guessed. Names, descriptions, defaults and options stay plain text.
import { Lexer, parse, Parser } from "yaml";

export const WORKFLOW_INPUT_TYPES = ["string", "number", "boolean", "choice", "environment"] as const;

export type WorkflowInputType = (typeof WORKFLOW_INPUT_TYPES)[number];

export interface WorkflowInputDefinition {
  readonly key: string;
  readonly type: WorkflowInputType;
  readonly required: boolean;
  /** The declared default as text (`true`/`false` for a boolean); null when none. */
  readonly default: string | null;
  readonly description: string | null;
  /** The options of a `choice` input; empty for every other type. */
  readonly options: readonly string[];
}

export type WorkflowDefinition =
  | { readonly kind: "dispatchable"; readonly inputs: readonly WorkflowInputDefinition[] }
  | { readonly kind: "not_dispatchable" }
  | { readonly kind: "invalid" };

const DISPATCH_EVENT = "workflow_dispatch";
const INVALID: WorkflowDefinition = { kind: "invalid" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWorkflowInputType(value: string): value is WorkflowInputType {
  return (WORKFLOW_INPUT_TYPES as readonly string[]).includes(value);
}

/** A YAML scalar as text; null for anything that is not a scalar. */
function toText(value: unknown): string | null {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return null;
}

function parseInput(key: string, value: unknown): WorkflowInputDefinition | null {
  const declared = value === null ? {} : value;
  if (!isRecord(declared)) {
    return null;
  }
  const type = declared.type === undefined ? "string" : toText(declared.type);
  if (type === null || !isWorkflowInputType(type)) {
    return null;
  }
  const options = type === "choice" ? declared.options : [];
  if (!Array.isArray(options) || (type === "choice" && options.length === 0)) {
    return null;
  }
  const optionTexts = options.map(toText);
  if (optionTexts.some((option) => option === null)) {
    return null;
  }
  const defaultValue = declared.default === undefined || declared.default === null ? null : toText(declared.default);
  if (declared.default !== undefined && declared.default !== null && defaultValue === null) {
    return null;
  }
  return {
    key,
    type,
    required: declared.required === true,
    default: defaultValue,
    description: typeof declared.description === "string" ? declared.description : null,
    options: optionTexts.filter((option) => option !== null),
  };
}

/** Whether `on:` takes `workflow_dispatch`, and what it declares under it (null for nothing). */
function findDispatchTrigger(on: unknown): { readonly found: boolean; readonly value: unknown } {
  if (on === DISPATCH_EVENT) {
    return { found: true, value: null };
  }
  if (Array.isArray(on)) {
    return { found: on.includes(DISPATCH_EVENT), value: null };
  }
  if (isRecord(on) && Object.hasOwn(on, DISPATCH_EVENT)) {
    return { found: true, value: on[DISPATCH_EVENT] };
  }
  return { found: false, value: null };
}

/**
 * The longest workflow file read, in characters: real ones are a few thousand. The YAML parser takes time quadratic in
 * some texts, and it runs on the server's only event loop.
 */
export const MAX_WORKFLOW_LENGTH = 64_000;

/** The deepest nesting read: real workflows stay under ten levels. */
const MAX_NESTING = 64;

/**
 * Whether the text nests deeper than any workflow does. `parse` recurses once per level, and a text of a few kilobytes
 * can exhaust the stack in a way that ends the whole process, past any `catch`. This reads the same syntax without
 * recursion.
 */
function isTooDeep(text: string): boolean {
  const parser = new Parser();
  for (const lexeme of new Lexer().lex(text)) {
    // Only the parser's depth matters here; its tokens are read again by `parse`.
    Array.from(parser.next(lexeme));
    if (parser.stack.length > MAX_NESTING) {
      return true;
    }
  }
  return false;
}

export function parseWorkflowDefinition(text: string): WorkflowDefinition {
  if (text.length > MAX_WORKFLOW_LENGTH || isTooDeep(text)) {
    return INVALID;
  }
  let document: unknown;
  try {
    // No pretty errors: drawing the failing place costs far more than parsing, and nobody reads it.
    // YAML 1.2: `on` stays a string key (YAML 1.1 would read it as `true`, which is accepted below as well).
    document = parse(text, { version: "1.2", maxAliasCount: 50, prettyErrors: false });
  } catch {
    return INVALID;
  }
  if (!isRecord(document)) {
    return INVALID;
  }
  const on = Object.hasOwn(document, "on") ? document.on : document.true;
  const trigger = findDispatchTrigger(on);
  if (!trigger.found) {
    return { kind: "not_dispatchable" };
  }
  if (trigger.value === null) {
    return { kind: "dispatchable", inputs: [] };
  }
  if (!isRecord(trigger.value)) {
    return INVALID;
  }
  const declaredInputs = trigger.value.inputs ?? {};
  if (!isRecord(declaredInputs)) {
    return INVALID;
  }
  const inputs: WorkflowInputDefinition[] = [];
  for (const [key, value] of Object.entries(declaredInputs)) {
    const input = parseInput(key, value);
    if (input === null) {
      return INVALID;
    }
    inputs.push(input);
  }
  return { kind: "dispatchable", inputs };
}
