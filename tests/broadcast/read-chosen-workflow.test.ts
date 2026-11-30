// WD-2: the send reads the chosen workflow's file again in every picked project, so the inputs are checked against the
// files as they are now; a project whose file cannot be read holds no definition and declares nothing.
import { describe, expect, it } from "vitest";
import { readChosenWorkflow } from "../../src/broadcast/read-chosen-workflow.ts";
import { readProjectWorkflows } from "../../src/broadcast/load-workflow-listing.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createMemoryForges } from "../support/memory-forge.ts";

const PATH = ".github/workflows/quality.yml";
const PROJECTS = ["example-org/alpha-app", "example-org/beta-app", "example-org/gamma-app"] as const;
const [ALPHA, BETA, GAMMA] = PROJECTS;

function setUp() {
  const forges = createMemoryForges(PROJECTS);
  forges.get(ALPHA).files[PATH] = "on:\n  workflow_dispatch:\n    inputs:\n      scope:\n        required: true\n";
  forges.get(BETA).files[PATH] = "on: push\n";
  const client = createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forges.fetch });
  return { forges, client, repositories: PROJECTS.map((fullName) => ({ key: fullName, fullName })) };
}

describe("readChosenWorkflow", () => {
  it("reads the chosen file in each picked project only, in the list's order", async () => {
    const { forges, client, repositories } = setUp();

    const projects = await readChosenWorkflow(client, repositories, new Set([BETA, ALPHA]), PATH);

    expect(projects.map((project) => [project.fullName, project.workflows?.[0]?.definition])).toEqual([
      [ALPHA, { kind: "dispatchable", inputs: [{ key: "scope", type: "string", required: true, default: null, description: null, options: [] }] }],
      [BETA, { kind: "not_dispatchable" }],
    ]);
    expect(forges.get(GAMMA).calls).toHaveLength(0);
  });

  it("holds no definition for a file the forge does not serve", async () => {
    const { client, repositories } = setUp();

    expect((await readChosenWorkflow(client, repositories, new Set([GAMMA]), PATH))[0]?.workflows?.[0]?.definition).toBeNull();
  });
});

describe("readProjectWorkflows", () => {
  it("lists the active workflows with what each file declares", async () => {
    const { client } = setUp();

    expect(await readProjectWorkflows(client, ALPHA)).toEqual([
      { path: PATH, name: "Quality review", definition: { kind: "dispatchable", inputs: [{ key: "scope", type: "string", required: true, default: null, description: null, options: [] }] } },
    ]);
    expect(await readProjectWorkflows(client, GAMMA)).toEqual([{ path: PATH, name: "Quality review", definition: null }]);
  });
});
