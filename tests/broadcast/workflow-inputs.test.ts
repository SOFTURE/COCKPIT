// WD-2: the typed input fields of the chosen workflow (the union across the picked projects), the submitted values'
// check before any dispatch, and the inputs one project gets.
import { describe, expect, it } from "vitest";
import type { WorkflowInputDefinition } from "../../src/forge/workflow-definition.ts";
import type { ProjectWorkflows } from "../../src/broadcast/workflow-choices.ts";
import { checkWorkflowInputs, getSubmittedInputs, getWorkflowInputFields, pickDeclaredInputs } from "../../src/broadcast/workflow-inputs.ts";

const PATH = ".github/workflows/quality.yml";

function input(key: string, fields: Partial<WorkflowInputDefinition> = {}): WorkflowInputDefinition {
  return { key, type: "string", required: false, default: null, description: null, options: [], ...fields };
}

function project(key: string, inputs: WorkflowInputDefinition[] | null): ProjectWorkflows {
  return {
    key,
    fullName: `example-org/${key}`,
    workflows: [{ path: PATH, name: "Quality review", definition: inputs === null ? { kind: "not_dispatchable" } : { kind: "dispatchable", inputs } }],
  };
}

const PROJECTS = [
  project("alpha-app", [input("scope", { required: true, default: "all" }), input("dry_run", { type: "boolean", default: "false" })]),
  project("beta-app", [input("scope", { description: "differs here" }), input("level", { type: "choice", options: ["low", "high"], required: true })]),
  project("gamma-app", null),
];
const ALL = new Set(["alpha-app", "beta-app", "gamma-app"]);

describe("getWorkflowInputFields", () => {
  it("shows the union across the picked projects, the first definition holding, required when any requires it", () => {
    const fields = getWorkflowInputFields(PROJECTS, ALL, PATH);
    expect(fields.map((field) => [field.key, field.type, field.required, field.default, field.description, field.missingIn])).toEqual([
      ["scope", "string", true, "all", null, []],
      ["dry_run", "boolean", false, "false", null, ["example-org/beta-app"]],
      ["level", "choice", true, null, null, ["example-org/alpha-app"]],
    ]);
  });

  it("uses only the picked projects that can dispatch the workflow", () => {
    expect(getWorkflowInputFields(PROJECTS, new Set(["alpha-app", "gamma-app"]), PATH).map((field) => [field.key, field.missingIn])).toEqual([
      ["scope", []],
      ["dry_run", []],
    ]);
    expect(getWorkflowInputFields(PROJECTS, new Set(), PATH)).toEqual([]);
  });
});

describe("checkWorkflowInputs", () => {
  const fields = getWorkflowInputFields([...PROJECTS, project("delta-app", [input("depth", { type: "number" })])], new Set([...ALL, "delta-app"]), PATH);

  it("keeps filled values and leaves empty optional ones out", () => {
    expect(checkWorkflowInputs(fields, { scope: "docs", dry_run: "true", level: "high", depth: "" })).toEqual({
      ok: true,
      value: { scope: "docs", dry_run: "true", level: "high" },
    });
  });

  it("refuses a missing required input", () => {
    expect(checkWorkflowInputs(fields, { scope: " ", level: "low" })).toEqual({ ok: false, error: { kind: "required", key: "scope" } });
    expect(checkWorkflowInputs(fields, { scope: "all" })).toEqual({ ok: false, error: { kind: "required", key: "level" } });
  });

  it("refuses a choice outside its options, a boolean other than true or false, and a number that is not one", () => {
    expect(checkWorkflowInputs(fields, { scope: "all", level: "medium" })).toEqual({ ok: false, error: { kind: "not_option", key: "level" } });
    expect(checkWorkflowInputs(fields, { scope: "all", level: "low", dry_run: "yes" })).toEqual({ ok: false, error: { kind: "not_boolean", key: "dry_run" } });
    expect(checkWorkflowInputs(fields, { scope: "all", level: "low", depth: "three" })).toEqual({ ok: false, error: { kind: "not_number", key: "depth" } });
  });

  it("refuses a key no project declares and a value that is too long", () => {
    expect(checkWorkflowInputs(fields, { scope: "all", level: "low", extra: "x" })).toEqual({ ok: false, error: { kind: "unknown", key: "extra" } });
    expect(checkWorkflowInputs(fields, { scope: "a".repeat(1001), level: "low" })).toEqual({ ok: false, error: { kind: "too_long", key: "scope" } });
  });

  it("refuses more than 10 filled inputs", () => {
    const many = Array.from({ length: 11 }, (_, index) => input(`in_${String(index)}`));
    const manyFields = getWorkflowInputFields([project("alpha-app", many)], new Set(["alpha-app"]), PATH);
    expect(checkWorkflowInputs(manyFields, Object.fromEntries(many.map((entry) => [entry.key, "x"])))).toEqual({ ok: false, error: { kind: "too_many" } });
  });
});

describe("getSubmittedInputs", () => {
  it("reads the input.<key> fields of a form and nothing else", () => {
    const form = new FormData();
    form.set("title", "Weekly");
    form.set("input.scope", "all");
    form.set("input.dry_run", "false");
    expect(getSubmittedInputs(form.entries())).toEqual({ scope: "all", dry_run: "false" });
  });
});

describe("pickDeclaredInputs", () => {
  it("keeps only the inputs the project's file declares", () => {
    expect(pickDeclaredInputs({ kind: "dispatchable", inputs: [input("scope")] }, { scope: "all", dry_run: "true" })).toEqual({ scope: "all" });
  });

  it("keeps every input when the file could not be read or does not take a dispatch", () => {
    expect(pickDeclaredInputs(null, { scope: "all" })).toEqual({ scope: "all" });
    expect(pickDeclaredInputs({ kind: "invalid" }, { scope: "all" })).toEqual({ scope: "all" });
  });
});

describe("an input named like a member every object has", () => {
  it("reads as not submitted until it is", () => {
    const fields = getWorkflowInputFields([project("alpha-app", [input("constructor")])], new Set(["alpha-app"]), PATH);

    expect(checkWorkflowInputs(fields, getSubmittedInputs([]))).toEqual({ ok: true, value: {} });
    expect(checkWorkflowInputs(fields, getSubmittedInputs([["input.constructor", "x"]]))).toEqual({ ok: true, value: { constructor: "x" } });
  });
});
