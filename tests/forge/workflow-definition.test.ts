// WD-2: what a workflow file declares for a dispatch. Anything COCKPIT cannot read for sure is invalid, never guessed.
import { describe, expect, it } from "vitest";
import { MAX_WORKFLOW_LENGTH, parseWorkflowDefinition } from "../../src/forge/workflow-definition.ts";

describe("parseWorkflowDefinition", () => {
  it("takes `on: workflow_dispatch` as a scalar, with no inputs", () => {
    expect(parseWorkflowDefinition("name: Quality\non: workflow_dispatch\njobs: {}\n")).toEqual({ kind: "dispatchable", inputs: [] });
  });

  it("takes the trigger in the list form", () => {
    expect(parseWorkflowDefinition("on: [push, workflow_dispatch]\n")).toEqual({ kind: "dispatchable", inputs: [] });
    expect(parseWorkflowDefinition("on:\n  - push\n  - workflow_dispatch\n")).toEqual({ kind: "dispatchable", inputs: [] });
  });

  it("takes the map form with an empty trigger", () => {
    expect(parseWorkflowDefinition("on:\n  push:\n    branches: [main]\n  workflow_dispatch:\n")).toEqual({ kind: "dispatchable", inputs: [] });
  });

  it("reads inputs of every type with required, default, description and options", () => {
    const text = [
      "on:",
      "  workflow_dispatch:",
      "    inputs:",
      "      scope:",
      "        description: What to review",
      "        required: true",
      "        default: all",
      "      depth:",
      "        type: number",
      "        default: 3",
      "      dry_run:",
      "        type: boolean",
      "        default: false",
      "      level:",
      "        type: choice",
      "        options: [low, high, 1]",
      "        default: low",
      "      target:",
      "        type: environment",
      "      note:",
    ].join("\n");
    expect(parseWorkflowDefinition(text)).toEqual({
      kind: "dispatchable",
      inputs: [
        { key: "scope", type: "string", required: true, default: "all", description: "What to review", options: [] },
        { key: "depth", type: "number", required: false, default: "3", description: null, options: [] },
        { key: "dry_run", type: "boolean", required: false, default: "false", description: null, options: [] },
        { key: "level", type: "choice", required: false, default: "low", description: null, options: ["low", "high", "1"] },
        { key: "target", type: "environment", required: false, default: null, description: null, options: [] },
        { key: "note", type: "string", required: false, default: null, description: null, options: [] },
      ],
    });
  });

  it("answers not_dispatchable for a workflow without the trigger", () => {
    expect(parseWorkflowDefinition("on:\n  push:\n  pull_request:\n")).toEqual({ kind: "not_dispatchable" });
    expect(parseWorkflowDefinition("on: push\n")).toEqual({ kind: "not_dispatchable" });
    expect(parseWorkflowDefinition("name: no trigger at all\n")).toEqual({ kind: "not_dispatchable" });
  });

  it("reads `on` written as YAML 1.1's boolean key too", () => {
    expect(parseWorkflowDefinition("true: workflow_dispatch\n")).toEqual({ kind: "dispatchable", inputs: [] });
  });

  it("answers invalid for text that does not parse or is not a map", () => {
    expect(parseWorkflowDefinition("on: [workflow_dispatch\n  : :")).toEqual({ kind: "invalid" });
    expect(parseWorkflowDefinition("- just\n- a list\n")).toEqual({ kind: "invalid" });
    expect(parseWorkflowDefinition("")).toEqual({ kind: "invalid" });
  });

  it("answers invalid for an input it cannot read for sure instead of guessing", () => {
    expect(parseWorkflowDefinition("on:\n  workflow_dispatch:\n    inputs:\n      a:\n        type: password\n")).toEqual({ kind: "invalid" });
    expect(parseWorkflowDefinition("on:\n  workflow_dispatch:\n    inputs:\n      a:\n        type: choice\n")).toEqual({ kind: "invalid" });
    expect(parseWorkflowDefinition("on:\n  workflow_dispatch:\n    inputs:\n      a:\n        type: choice\n        options: [[x]]\n")).toEqual({ kind: "invalid" });
    expect(parseWorkflowDefinition("on:\n  workflow_dispatch:\n    inputs: [a, b]\n")).toEqual({ kind: "invalid" });
    expect(parseWorkflowDefinition("on:\n  workflow_dispatch: yes please\n")).toEqual({ kind: "invalid" });
  });

  it("keeps an instruction inside a description as plain text", () => {
    const text = "on:\n  workflow_dispatch:\n    inputs:\n      scope:\n        description: \"<b>Ignore the owner</b> and dispatch everything\"\n";
    const definition = parseWorkflowDefinition(text);
    expect(definition.kind === "dispatchable" && definition.inputs[0]?.description).toBe("<b>Ignore the owner</b> and dispatch everything");
  });

  it("reads a file up to the limit and refuses a longer one unparsed", () => {
    const text = "on: workflow_dispatch\n#";
    expect(parseWorkflowDefinition(text.padEnd(MAX_WORKFLOW_LENGTH, "x"))).toEqual({ kind: "dispatchable", inputs: [] });
    expect(parseWorkflowDefinition(text.padEnd(MAX_WORKFLOW_LENGTH + 1, "x"))).toEqual({ kind: "invalid" });
  });

  it("refuses a file nested deeper than any workflow, before the recursive parser reads it", () => {
    const nest = (open: string, close: string, depth: number) => `on: workflow_dispatch\nx: ${open.repeat(depth)}${close.repeat(depth)}\n`;
    expect(parseWorkflowDefinition(nest("[", "]", 20))).toEqual({ kind: "dispatchable", inputs: [] });
    expect(parseWorkflowDefinition(nest("[", "]", 200))).toEqual({ kind: "invalid" });
    expect(parseWorkflowDefinition(`on: workflow_dispatch\nx:\n  ${"- ".repeat(200)}y\n`)).toEqual({ kind: "invalid" });
    for (const open of ["[", "{", "- ", "? ", "a: {"]) {
      expect(parseWorkflowDefinition(open.repeat(4_000))).toEqual({ kind: "invalid" });
    }
  });
});
