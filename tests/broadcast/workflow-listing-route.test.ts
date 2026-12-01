// The Run form's workflow listing crosses the network as JSON: the schema takes the route's answer back whole, and a
// listing without forge access (null) stays null.
import { describe, expect, it } from "vitest";
import type { WorkflowListingAnswer } from "../../src/broadcast/workflow-listing-route.ts";
import { workflowListingAnswerSchema } from "../../src/broadcast/workflow-listing-route.ts";

const ANSWER: WorkflowListingAnswer = {
  projects: [
    {
      key: "example-org/relay-app",
      fullName: "example-org/relay-app",
      workflows: [
        {
          path: ".github/workflows/quality.yml",
          name: "Quality review",
          definition: { kind: "dispatchable", inputs: [{ key: "dry_run", type: "boolean", required: false, default: "true", description: null, options: [] }] },
        },
        { path: ".github/workflows/deploy.yml", name: "Deploy", definition: { kind: "not_dispatchable" } },
        { path: ".github/workflows/lint.yml", name: "Lint", definition: null },
      ],
    },
    { key: "example-org/relay-docs", fullName: "example-org/relay-docs", workflows: null },
  ],
};

describe("workflowListingAnswerSchema", () => {
  it("takes the route's answer back whole", () => {
    expect(workflowListingAnswerSchema.parse(JSON.parse(JSON.stringify(ANSWER)))).toEqual(ANSWER);
  });

  it("keeps a listing without forge access null", () => {
    expect(workflowListingAnswerSchema.parse({ projects: null })).toEqual({ projects: null });
  });

  it("rejects an unknown definition kind", () => {
    expect(workflowListingAnswerSchema.safeParse({ projects: [{ key: "a", fullName: "a/b", workflows: [{ path: "p", name: "n", definition: { kind: "other" } }] }] }).success).toBe(false);
  });
});
