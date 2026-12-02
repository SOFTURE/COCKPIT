// The job log read (`getJobLog`): the forge answers with a redirect to a signed URL on another host, which must get
// the log without the token; a log that cannot be read maps to the usual read failures.
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { fakeFetch } from "@softure-ai/testing";
import { afterEach, describe, expect, it } from "vitest";
import { createForgeClient, MAX_JOB_LOG_BYTES } from "../../src/forge/client.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";

const LOG_URL = `${TEST_FORGE_API}/repos/example-org/alpha-app/actions/jobs/7/logs`;

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((resolve) => server.close(resolve))));
});

async function listen(handler: Parameters<typeof createServer>[1]): Promise<string> {
  const server = createServer(handler);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
}

describe("getJobLog", () => {
  it("follows the forge's redirect to the log's host without sending the token there", async () => {
    const blobHeaders: IncomingHttpHeaders[] = [];
    const blob = await listen((request, response) => {
      blobHeaders.push(request.headers);
      response.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
      response.end("2026-12-02T07:00:01Z context-doctor failure codes: roadmap-left (1)\n");
    });
    const forgeHeaders: IncomingHttpHeaders[] = [];
    const forge = await listen((request, response) => {
      forgeHeaders.push(request.headers);
      response.writeHead(302, { location: `${blob}/signed/log.txt?sig=abc` });
      response.end();
    });

    const client = createForgeClient({ token: "secret-token", baseUrl: forge });
    const answer = await client.getJobLog("example-org", "alpha-app", 7);

    expect(answer).toEqual({ ok: true, value: "2026-12-02T07:00:01Z context-doctor failure codes: roadmap-left (1)\n" });
    expect(forgeHeaders[0]?.authorization).toBe("Bearer secret-token");
    expect(blobHeaders).toHaveLength(1);
    expect(blobHeaders[0]?.authorization).toBeUndefined();
  });

  it("answers not_found, refused and rate_limited as the other reads do", async () => {
    const cases = [
      { status: 404, expected: { ok: false, kind: "not_found" } },
      { status: 403, expected: { ok: false, kind: "refused", status: 403 } },
      { status: 410, expected: { ok: false, kind: "refused", status: 410 } },
      { status: 429, expected: { ok: false, kind: "rate_limited", retryAfterSeconds: 12 } },
    ];
    for (const { status, expected } of cases) {
      const forge = fakeFetch([{ method: "GET", url: LOG_URL, status, body: "", headers: { "retry-after": "12" } }]);
      const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
      expect(await client.getJobLog("example-org", "alpha-app", 7)).toMatchObject(expected);
      forge.expectAllUsed();
    }
  });

  it("refuses a log larger than the cap", async () => {
    const forge = fakeFetch([{ method: "GET", url: LOG_URL, body: "x".repeat(MAX_JOB_LOG_BYTES + 1) }]);
    const client = createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch });
    expect(await client.getJobLog("example-org", "alpha-app", 7)).toEqual({ ok: false, kind: "invalid_answer" });
  });
});
