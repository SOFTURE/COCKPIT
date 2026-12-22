// The inputs of a workflow broadcast (WD-2): the typed fields the form shows for the chosen workflow in the picked
// projects (the union of what each project's file declares), the values the form submits, their check against those
// fields before any dispatch, and the subset one project declares. Pure.
import type { WorkflowDefinition, WorkflowInputDefinition } from "../forge/workflow-definition.ts";
import type { ProjectWorkflows } from "./workflow-choices.ts";

/** The forge's limit on a dispatch's inputs. */
export const MAX_WORKFLOW_INPUTS = 10;

/** The longest value of one input the form sends. */
export const MAX_WORKFLOW_INPUT_LENGTH = 1_000;

/** Form fields named `input.<key>` carry the inputs' values. */
export const WORKFLOW_INPUT_FIELD_PREFIX = "input.";

export interface WorkflowInputField extends WorkflowInputDefinition {
  /** Picked projects that can dispatch the workflow but do not declare this input: it is not sent to them. */
  readonly missingIn: readonly string[];
}

export type WorkflowInputError =
  | { readonly kind: "unknown" | "required" | "not_option" | "not_boolean" | "not_number" | "too_long"; readonly key: string }
  | { readonly kind: "too_many" };

export type CheckedWorkflowInputs =
  | { readonly ok: true; readonly value: Record<string, string> }
  | { readonly ok: false; readonly error: WorkflowInputError };

function getDispatchInputs(definition: WorkflowDefinition | null): readonly WorkflowInputDefinition[] | null {
  return definition?.kind === "dispatchable" ? definition.inputs : null;
}

/**
 * One field per input the chosen workflow declares in any picked project that can dispatch it, in the order the files
 * declare them. Where projects differ, the first project's definition of a key holds, and an input is required when
 * any project requires it.
 */
export function getWorkflowInputFields(projects: readonly ProjectWorkflows[], picked: ReadonlySet<string>, path: string): WorkflowInputField[] {
  const declarations = projects
    .filter((project) => picked.has(project.key))
    .flatMap((project) => {
      const inputs = getDispatchInputs(project.workflows?.find((workflow) => workflow.path === path)?.definition ?? null);
      return inputs === null ? [] : [{ fullName: project.fullName, inputs }];
    });
  const fields = new Map<string, WorkflowInputDefinition>();
  for (const { inputs } of declarations) {
    for (const input of inputs) {
      const known = fields.get(input.key);
      fields.set(input.key, known === undefined ? input : { ...known, required: known.required || input.required });
    }
  }
  return [...fields.values()].map((field) => ({
    ...field,
    missingIn: declarations.filter(({ inputs }) => !inputs.some((input) => input.key === field.key)).map(({ fullName }) => fullName),
  }));
}

/** The `input.<key>` values of a submitted form, by key. */
export function getSubmittedInputs(entries: Iterable<readonly [string, unknown]>): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [name, value] of entries) {
    if (name.startsWith(WORKFLOW_INPUT_FIELD_PREFIX) && typeof value === "string") {
      values[name.slice(WORKFLOW_INPUT_FIELD_PREFIX.length)] = value;
    }
  }
  return values;
}

function checkValue(field: WorkflowInputField, value: string): WorkflowInputError["kind"] | null {
  if (value.length > MAX_WORKFLOW_INPUT_LENGTH) {
    return "too_long";
  }
  if (field.type === "boolean" && value !== "true" && value !== "false") {
    return "not_boolean";
  }
  if (field.type === "choice" && !field.options.includes(value)) {
    return "not_option";
  }
  if (field.type === "number" && !Number.isFinite(Number(value))) {
    return "not_number";
  }
  return null;
}

/**
 * The submitted values checked against the fields: no unknown key, every required input filled, a choice among its
 * options, a boolean `true`/`false`, a number a number. An empty optional input is left out of the dispatch.
 */
export function checkWorkflowInputs(fields: readonly WorkflowInputField[], values: Readonly<Record<string, string>>): CheckedWorkflowInputs {
  const unknown = Object.keys(values).find((key) => !fields.some((field) => field.key === key));
  if (unknown !== undefined) {
    return { ok: false, error: { kind: "unknown", key: unknown } };
  }
  const checked: Record<string, string> = {};
  for (const field of fields) {
    // An input may be named like a member every object has (`constructor`): only a submitted value counts.
    const value = Object.hasOwn(values, field.key) ? (values[field.key] ?? "") : "";
    if (value.trim() === "") {
      if (field.required) {
        return { ok: false, error: { kind: "required", key: field.key } };
      }
      continue;
    }
    const problem = checkValue(field, value);
    if (problem !== null) {
      return { ok: false, error: { kind: problem, key: field.key } };
    }
    checked[field.key] = value;
  }
  return Object.keys(checked).length > MAX_WORKFLOW_INPUTS ? { ok: false, error: { kind: "too_many" } } : { ok: true, value: checked };
}

/** The inputs one project's file declares; all of them when its definition is not a dispatchable one (the forge decides). */
export function pickDeclaredInputs(definition: WorkflowDefinition | null, inputs: Readonly<Record<string, string>>): Record<string, string> {
  const declared = getDispatchInputs(definition);
  if (declared === null) {
    return { ...inputs };
  }
  return Object.fromEntries(Object.entries(inputs).filter(([key]) => declared.some((input) => input.key === key)));
}
