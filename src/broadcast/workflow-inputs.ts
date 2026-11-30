// The inputs of a workflow broadcast as the owner types them (WD-1): one `key=value` per line. Blank lines are skipped,
// the value is everything after the first `=` (it may hold `=`), keys are unique, and the forge takes at most 10.

/** The forge's limit on a dispatch's inputs. */
export const MAX_WORKFLOW_INPUTS = 10;

/** The longest inputs text the form sends; longer text is refused before it is read. */
export const MAX_WORKFLOW_INPUTS_LENGTH = 10_000;

const INPUT_KEY = /^[A-Za-z_][A-Za-z0-9_-]*$/;

export type WorkflowInputsError =
  | { readonly kind: "invalid_line"; readonly line: number }
  | { readonly kind: "duplicate_key"; readonly key: string }
  | { readonly kind: "too_many" };

export type ParsedWorkflowInputs =
  | { readonly ok: true; readonly value: Record<string, string> }
  | { readonly ok: false; readonly error: WorkflowInputsError };

export function parseWorkflowInputs(text: string): ParsedWorkflowInputs {
  const inputs: Record<string, string> = {};
  const lines = text.split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (line.trim() === "") {
      continue;
    }
    const separator = line.indexOf("=");
    const key = separator === -1 ? "" : line.slice(0, separator).trim();
    if (!INPUT_KEY.test(key)) {
      return { ok: false, error: { kind: "invalid_line", line: index + 1 } };
    }
    if (Object.hasOwn(inputs, key)) {
      return { ok: false, error: { kind: "duplicate_key", key } };
    }
    inputs[key] = line.slice(separator + 1).trim();
  }
  return Object.keys(inputs).length > MAX_WORKFLOW_INPUTS ? { ok: false, error: { kind: "too_many" } } : { ok: true, value: inputs };
}

/** The inputs as the form shows them again: one `key=value` per line. */
export function formatWorkflowInputs(inputs: Readonly<Record<string, string>>): string {
  return Object.entries(inputs)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
}
