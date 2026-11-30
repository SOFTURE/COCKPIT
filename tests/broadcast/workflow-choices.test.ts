// WD-1: the form's workflow choices for the picked projects, and which of them lack the chosen one.
import { describe, expect, it } from "vitest";
import { getWorkflowChoices, type ProjectWorkflows } from "../../src/broadcast/workflow-choices.ts";

const QUALITY = { path: ".github/workflows/quality.yml", name: "Quality review" };
const DEPLOY = { path: ".github/workflows/deploy.yml", name: "Deploy" };
const PROJECTS: ProjectWorkflows[] = [
  { key: "a", fullName: "example-org/alpha-app", workflows: [QUALITY, DEPLOY] },
  { key: "b", fullName: "example-org/beta-app", workflows: [QUALITY] },
  { key: "c", fullName: "example-org/gamma-app", workflows: null },
  { key: "d", fullName: "example-org/delta-app", workflows: [{ path: ".github/workflows/lint.yml", name: "Lint" }] },
];

describe("getWorkflowChoices", () => {
  it("merges the picked projects' workflows by path with how many have each", () => {
    expect(getWorkflowChoices(PROJECTS, new Set(["a", "b", "c"]), null)).toEqual({
      choices: [
        { path: ".github/workflows/deploy.yml", name: "Deploy", pickedCount: 1 },
        { path: ".github/workflows/quality.yml", name: "Quality review", pickedCount: 2 },
      ],
      missing: [],
      unreadable: ["example-org/gamma-app"],
    });
  });

  it("names the picked projects that lack the chosen workflow, leaving out unreadable and unpicked ones", () => {
    expect(getWorkflowChoices(PROJECTS, new Set(["a", "b", "c"]), DEPLOY.path).missing).toEqual(["example-org/beta-app"]);
    expect(getWorkflowChoices(PROJECTS, new Set(["a"]), DEPLOY.path).missing).toEqual([]);
  });

  it("offers nothing when no project is picked", () => {
    expect(getWorkflowChoices(PROJECTS, new Set(), null)).toEqual({ choices: [], missing: [], unreadable: [] });
  });
});
