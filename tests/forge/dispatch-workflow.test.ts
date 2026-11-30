// WD-1: the forge client's dispatch posts exactly the workflow's path and body, and maps every answer.
import { fakeFetch } from "@softure-ai/testing";
import { describe, expect, it } from "vitest";
import { createForgeClient } from "../../src/forge/client.ts";
import { createTokenRouter } from "../../src/forge/token-router.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";

const DISPATCH_URL = `${TEST_FORGE_API}/repos/example-org/alpha-app/actions/workflows/quality.yml/dispatches`;
const DISPATCH = { workflowFile: "quality.yml", ref: "main", inputs: { scope: "all", note: "a=b" } } as const;

function createClient(answer: { status: number; json?: unknown }) {
  const forge = fakeFetch([{ method: "POST", url: DISPATCH_URL, status: answer.status, json: answer.json ?? null }]);
  return { forge, client: createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch }) };
}

describe("dispatchWorkflow", () => {
  it("posts the ref, the inputs and return_run_details to the workflow's dispatch path, and reads the run", async () => {
    const { forge, client } = createClient({ status: 200, json: { workflow_run_id: 901, run_url: "x", html_url: "https://forge.example.test/example-org/alpha-app/actions/runs/901" } });

    expect(await client.dispatchWorkflow("example-org", "alpha-app", DISPATCH)).toEqual({
      ok: true,
      value: { runId: 901, runUrl: "https://forge.example.test/example-org/alpha-app/actions/runs/901" },
    });
    expect(forge.calls.map((call) => [call.method, call.url, call.json])).toEqual([
      ["POST", DISPATCH_URL, { ref: "main", inputs: { scope: "all", note: "a=b" }, return_run_details: true }],
    ]);
  });

  it("takes a bare 204 as dispatched without a run", async () => {
    const forge = fakeFetch([{ method: "POST", url: DISPATCH_URL, status: 204 }]);
    const client = createForgeClient({ token: "test-token", baseUrl: TEST_FORGE_API, fetch: forge.fetch });

    expect(await client.dispatchWorkflow("example-org", "alpha-app", DISPATCH)).toEqual({ ok: true, value: { runId: null, runUrl: null } });
  });

  it.each([
    [404, { kind: "not_found", httpStatus: 404 }],
    [403, { kind: "refused", status: 403, acceptedPermissions: null, httpStatus: 403 }],
    [401, { kind: "unauthorized", httpStatus: 401 }],
    [422, { kind: "refused", status: 422, acceptedPermissions: null, httpStatus: 422 }],
    [429, { kind: "rate_limited", retryAfterSeconds: null, httpStatus: 429 }],
    [502, { kind: "unavailable", httpStatus: 502 }],
  ])("maps a %i answer with its status", async (status, failure) => {
    const { client } = createClient({ status, json: { message: "No" } });

    expect(await client.dispatchWorkflow("example-org", "alpha-app", DISPATCH)).toEqual({ ok: false, ...failure });
  });

  it("names the token the repository's owner refused, past a token that does not see the repository", async () => {
    const other = createClient({ status: 404, json: { message: "Not Found" } });
    const owner = createClient({ status: 422, json: { message: "Unexpected inputs" } });
    const router = createTokenRouter([other.client, owner.client], new Map(), ["FORGE_TOKEN", "FORGE_EXTRA_TOKENS[1]"]);

    expect(await router.dispatchWorkflow("example-org", "alpha-app", DISPATCH)).toEqual({
      ok: false,
      kind: "refused",
      status: 422,
      acceptedPermissions: null,
      httpStatus: 422,
      token: "FORGE_EXTRA_TOKENS[1]",
    });
  });
});
