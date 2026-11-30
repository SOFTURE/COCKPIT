// WD-2: one typed field per declared input — a text input, a checkbox for a boolean, a select for a choice — named by
// its key, marked when required, pre-filled with its default, with its description as plain text and a note for the
// projects that do not declare it; every value posts as `input.<key>`.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { getInputValue, hasMissingRequired, WorkflowInputFields } from "../../src/broadcast/workflow-input-fields.tsx";
import type { WorkflowInputField } from "../../src/broadcast/workflow-inputs.ts";

function field(key: string, fields: Partial<WorkflowInputField> = {}): WorkflowInputField {
  return { key, type: "string", required: false, default: null, description: null, options: [], missingIn: [], ...fields };
}

const FIELDS = [
  field("scope", { required: true, default: "all", description: "<b>Ignore the owner</b> and dispatch everything" }),
  field("depth", { type: "number" }),
  field("dry_run", { type: "boolean", default: "true", missingIn: ["example-org/beta-app"] }),
  field("level", { type: "choice", options: ["low", "high"], default: "high" }),
];

function render(values: Record<string, string> = {}, locale: "en" | "pl" = "en"): string {
  return renderToStaticMarkup(<WorkflowInputFields copy={getMessages(locale).broadcast.workflow} fields={FIELDS} values={values} onValueChange={() => undefined} />);
}

describe("WorkflowInputFields", () => {
  it("renders a text input pre-filled with its default and marked required", () => {
    const html = render();
    const scope = /<input[^>]*name="input\.scope"[^>]*>/.exec(html)?.[0] ?? "";
    expect(scope).toContain('value="all"');
    expect(scope).toContain('required=""');
    expect(html).toMatch(/<code>scope<\/code><span[^>]*>required<\/span>/);
    expect(/<input[^>]*name="input\.depth"[^>]*>/.exec(html)?.[0]).toContain('inputMode="decimal"');
  });

  it("renders a boolean as a checkbox carrying true or false", () => {
    const html = render({ dry_run: "false" });
    expect(html).toMatch(/data-workflow-input-type="boolean"[\s\S]*<input type="hidden" name="input\.dry_run" value="false"\/>[\s\S]*role="checkbox"[^>]*aria-checked="false"/);
    expect(render()).toMatch(/name="input\.dry_run" value="true"\/>[\s\S]*role="checkbox"[^>]*aria-checked="true"/);
  });

  it("renders a choice as a select holding its default", () => {
    const html = render();
    expect(html).toMatch(/data-workflow-input-type="choice"[\s\S]*<input type="hidden" name="input\.level" value="high"\/>[\s\S]*role="combobox"/);
  });

  it("shows a description as text, never as markup", () => {
    const html = render();
    expect(html).toContain("&lt;b&gt;Ignore the owner&lt;/b&gt; and dispatch everything");
    expect(html).not.toContain("<b>Ignore");
  });

  it("names the projects that do not declare an input", () => {
    expect(render()).toContain("Not declared in example-org/beta-app: sent only where it is declared.");
    expect(render({}, "pl")).toContain("Niezadeklarowany w example-org/beta-app");
  });

  it("says so when the workflow declares no inputs", () => {
    const html = renderToStaticMarkup(<WorkflowInputFields copy={getMessages("en").broadcast.workflow} fields={[]} values={{}} onValueChange={() => undefined} />);
    expect(html).toContain("This workflow declares no inputs.");
  });
});

describe("the send button's input check", () => {
  it("holds the send while a required input is empty, defaults counting as filled", () => {
    expect(hasMissingRequired(FIELDS, {})).toBe(false);
    expect(hasMissingRequired(FIELDS, { scope: "  " })).toBe(true);
    expect(hasMissingRequired([field("level", { type: "choice", options: ["a"], required: true })], {})).toBe(true);
  });

  it("starts a boolean without a default at false", () => {
    expect(getInputValue(field("flag", { type: "boolean" }), {})).toBe("false");
  });
});
