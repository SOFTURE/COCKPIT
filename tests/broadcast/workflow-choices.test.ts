// WD-1/WD-2: the form's workflow choices for the picked projects: only workflows whose file takes `workflow_dispatch`,
// which picked projects cannot run the chosen one, and files that could not be read or parsed.
import { describe, expect, it } from "vitest";
import { getWorkflowChoices, type ProjectWorkflows } from "../../src/broadcast/workflow-choices.ts";

const DISPATCHABLE = { kind: "dispatchable", inputs: [] } as const;
const QUALITY = { path: ".github/workflows/quality.yml", name: "Quality review", definition: DISPATCHABLE };
const DEPLOY = { path: ".github/workflows/deploy.yml", name: "Deploy", definition: DISPATCHABLE };
const CI = { path: ".github/workflows/ci.yml", name: "CI", definition: { kind: "not_dispatchable" } } as const;
const PROJECTS: ProjectWorkflows[] = [
  { key: "a", fullName: "example-org/alpha-app", workflows: [QUALITY, DEPLOY, CI] },
  { key: "b", fullName: "example-org/beta-app", workflows: [QUALITY, { ...DEPLOY, definition: { kind: "not_dispatchable" } }] },
  { key: "c", fullName: "example-org/gamma-app", workflows: null },
  {
    key: "d",
    fullName: "example-org/delta-app",
    workflows: [
      { path: ".github/workflows/lint.yml", name: "Lint", definition: { kind: "invalid" } },
      { path: ".github/workflows/docs.yml", name: "Docs", definition: null },
    ],
  },
];

describe("getWorkflowChoices", () => {
  it("offers only dispatchable workflows of the picked projects, by path, with how many can run each", () => {
    expect(getWorkflowChoices(PROJECTS, new Set(["a", "b", "c"]), null)).toEqual({
      choices: [
        { path: ".github/workflows/deploy.yml", name: "Deploy", pickedCount: 1 },
        { path: ".github/workflows/quality.yml", name: "Quality review", pickedCount: 2 },
      ],
      missing: [],
      unreadable: ["example-org/gamma-app"],
      notRunnable: [],
    });
  });

  it("names the picked projects that cannot run the chosen workflow, leaving out unreadable and unpicked ones", () => {
    expect(getWorkflowChoices(PROJECTS, new Set(["a", "b", "c"]), DEPLOY.path).missing).toEqual(["example-org/beta-app"]);
    expect(getWorkflowChoices(PROJECTS, new Set(["a"]), DEPLOY.path).missing).toEqual([]);
  });

  it("lists files that could not be read or parsed as not runnable, never as choices", () => {
    expect(getWorkflowChoices(PROJECTS, new Set(["d"]), null)).toEqual({
      choices: [],
      missing: [],
      unreadable: [],
      notRunnable: [
        { path: ".github/workflows/docs.yml", projects: ["example-org/delta-app"] },
        { path: ".github/workflows/lint.yml", projects: ["example-org/delta-app"] },
      ],
    });
  });

  it("offers nothing when no project is picked", () => {
    expect(getWorkflowChoices(PROJECTS, new Set(), null)).toEqual({ choices: [], missing: [], unreadable: [], notRunnable: [] });
  });
});
