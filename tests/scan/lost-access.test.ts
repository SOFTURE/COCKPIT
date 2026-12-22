import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findAdapterReads } from "../../modules/adapters/reads.ts";
import { findForgeFacts } from "../../modules/overview/facts.ts";
import { insertRepository } from "../../modules/projects/queries.ts";
import { findReads } from "../../modules/projects/reads.ts";
import { createDeployAdapter } from "../../src/adapters/deploy/deploy-adapter.ts";
import { createForgeClient } from "../../src/forge/client.ts";
import { createTokenRouter, type OwnerHints } from "../../src/forge/token-router.ts";
import { scanProjects } from "../../src/scan/scan-projects.ts";
import { deployRun } from "../support/deploy-fixture.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";
import { createStateFixture } from "../support/state-fixture.ts";
import { createTestContext, TEST_START, type TestContext } from "../support/test-context.ts";

type Access = "live" | "expired" | "deselected" | "down" | "no_state" | "limited";
const DEPLOY = deployRun({ id: 7, event: "release", headBranch: "v1.2.3", createdAt: "2026-11-01T10:05:00Z", htmlUrl: "https://forge.example.test/run/7" });
const KEY = "example-org/alpha-app";
/** A token of another owner: the forge answers it 404 for every private repository of this one. */
const STRANGER = "stranger-token";
/** A token of another owner whose organisation refuses it everywhere. */
const REFUSED = "refused-token";

describe("a scan of a project the tokens lost", () => {
  let context: TestContext;
  let access: Access;

  beforeEach(async () => {
    context = await createTestContext();
    access = "live";
    await insertRepository(context.db, { key: KEY, fullName: KEY, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: TEST_START });
  });

  afterEach(async () => {
    await context.database.close();
  });

  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  function answer(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const { pathname } = new URL(input instanceof Request ? input.url : String(input));
    const authorization = new Headers(init?.headers).get("authorization");
    if (authorization === `Bearer ${REFUSED}`) {
      return Promise.resolve(json(403, { message: "Resource not accessible by personal access token" }));
    }
    if (authorization === `Bearer ${STRANGER}` || access === "deselected") {
      return Promise.resolve(json(404, { message: "Not Found" }));
    }
    if (access === "limited" && !pathname.includes("/contents/")) {
      return Promise.resolve(new Response("{}", { status: 429, headers: { "retry-after": "30" } }));
    }
    if (access === "no_state" || access === "limited") {
      return Promise.resolve(pathname.endsWith("state.json") ? json(404, { message: "Not Found" }) : pathname === `/repos/${KEY}` ? json(200, { full_name: KEY, default_branch: "main" }) : json(404, { message: "Not Found" }));
    }
    if (access !== "live") {
      return Promise.resolve(access === "expired" ? json(401, { message: "Bad credentials" }) : json(pathname.endsWith("state.json") ? 404 : 502, {}));
    }
    const answers: Readonly<Record<string, unknown>> = {
      "/contents/context/state.json": createStateFixture(),
      "/issues": [],
      "/releases/latest": { tag_name: "v1.2.3", published_at: "2026-11-01T10:00:00Z" },
      "/actions/workflows/deploy.yml/runs": { workflow_runs: [DEPLOY] },
      "/releases": [],
    };
    const body = answers[pathname.slice(`/repos/${KEY}`.length)];
    return Promise.resolve(body === undefined ? json(404, { message: "Not Found" }) : json(200, body));
  }

  /** Scans as the worker does: a new router per scan, the owners' hints shared by the process. */
  async function scanTwiceAfter(tokens: readonly string[], lost: Access) {
    const hints: OwnerHints = new Map();
    const scan = () => {
      const router = createTokenRouter(tokens.map((token) => createForgeClient({ token, baseUrl: TEST_FORGE_API, fetch: answer })), hints);
      return scanProjects({ db: context.db, client: router, clock: context.clock, adapters: [createDeployAdapter()] });
    };
    expect((await scan()).ok).toBe(true);
    const [before] = await readStored();
    access = lost;
    await scan();
    await scan();
    const [after] = await readStored();
    return { before, after };
  }

  async function readStored() {
    const [reads, facts, adapters] = [await findReads(context.db), await findForgeFacts(context.db), await findAdapterReads(context.db)];
    if (!reads.ok || !facts.ok || !adapters.ok) throw new Error("readStored: a read failed");
    return [{ status: reads.value[0]?.status, detail: reads.value[0]?.failureDetail, release: facts.value[0]?.release, deploy: adapters.value[0]?.status }];
  }

  it.each([
    ["an expired token behind another owner's", [STRANGER, "own-token"], "expired"],
    ["a repository taken out of the only token", ["own-token"], "deselected"],
  ] as const)("says the token cannot read it and keeps what is stored: %s", async (_name, tokens, lost) => {
    const { before, after } = await scanTwiceAfter(tokens, lost);

    expect(before).toMatchObject({ status: "ok", release: { version: "v1.2.3" }, deploy: "value" });
    expect(after).toEqual({ ...before, status: "not_readable", detail: { kind: "forge", status: 404, code: "refused" } });
  });

  it("says there is no state yet when only another owner's token is refused", async () => {
    const { after } = await scanTwiceAfter([REFUSED, "own-token"], "no_state");

    expect(after).toMatchObject({ status: "no_state", detail: null });
  });

  it("waits when the forge limits the question whether the repository is there", async () => {
    const { before, after } = await scanTwiceAfter(["own-token"], "limited");

    expect(after).toEqual(before);
  });

  it("does not call the state missing while the forge cannot say whether the repository is there", async () => {
    const { before, after } = await scanTwiceAfter(["own-token"], "down");

    expect(after).toEqual({ ...before, status: "unavailable", detail: { kind: "forge", status: null, code: "unavailable" } });
  });
});
