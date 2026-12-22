import { getAuthOptions } from "@softure-ai/auth/server";
import { createTestAccount } from "@softure-ai/auth/testing";
import { createMcpEndpoint, issueAccessToken, revokeAccessToken } from "@softure-ai/mcp-access/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCli, type CliIo } from "../../cli/run-cli.ts";
import { en } from "../../messages/en.ts";
import { fillMessage } from "../../messages/index.ts";
import { pl } from "../../messages/pl.ts";
import config from "../../softure.config.ts";
import { createCockpitServerFactory } from "../../src/mcp/cockpit-server.ts";
import type { AnswerState } from "../../src/inbox/build-inbox.ts";
import type { CockpitReader } from "../../src/mcp/cockpit-reader.ts";
import { overviewAnswerSchema, type ProjectAnswer } from "../../cli/answer-schemas.ts";
import { renderOverview } from "../../cli/render-views.ts";
import { PL_NOTES } from "../overview/pl/unreleased-notes.ts";
import { buildFreshness, freshnessRead } from "../support/release-freshness.ts";
import { buildFixtureOverview, HOSTILE_TEXT, FIXTURE_READER } from "../mcp/cockpit-fixture.ts";
import { createTestContext, type TestContext } from "../support/test-context.ts";

/** A read token never reaches the answer tool; the CLI only reads. */
const refuseAnswer = (): never => {
  throw new Error("the CLI tests never answer an entry");
};
const endpoint = createMcpEndpoint({ createServer: createCockpitServerFactory({ reader: FIXTURE_READER, answer: refuseAnswer, send: refuseAnswer, retry: refuseAnswer, promote: refuseAnswer }) });
const URL_VALUE = "http://cockpit.example.test";
const formatTime = (date: Date) => date.toISOString();

/** A fetch that hands the CLI's request to an endpoint, as the app's route would. */
function routeTo(target: typeof endpoint, ctx: TestContext): typeof fetch {
  return async (input, init) => {
    const request = new Request(input, init);
    const headers = new Headers(request.headers);
    headers.set("cf-connecting-ip", "198.18.0.9");
    return target(ctx, new Request(request.url, { method: request.method, headers, body: await request.text() }));
  };
}

interface Run {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

describe("the cockpit CLI", () => {
  let ctx: TestContext;
  let userId: string;
  let token: string;
  let fetchStub: typeof fetch;

  beforeEach(async () => {
    ctx = await createTestContext();
    const account = await createTestAccount(ctx.database.db, {
      email: "owner@example.com",
      createdAt: new Date(ctx.clock.now().getTime() - 60_000),
      password: "correct horse battery staple",
      scrypt: getAuthOptions(config).password.scrypt,
    });
    userId = account.id;
    const issued = await issueAccessToken(ctx, { userId, name: "Terminal", canWrite: false });
    if (!issued.ok) throw new Error(issued.error);
    token = issued.value.token;
    fetchStub = routeTo(endpoint, ctx);
  });

  afterEach(async () => {
    await ctx.database.close();
  });

  async function run(argv: string[], overrides: Partial<CliIo> = {}): Promise<Run> {
    const out: string[] = [];
    const errors: string[] = [];
    const code = await runCli(argv, {
      env: { COCKPIT_URL: URL_VALUE, COCKPIT_TOKEN: token },
      fetch: fetchStub,
      stdout: (text) => out.push(text),
      stderr: (text) => errors.push(text),
      formatTime,
      ...overrides,
    });
    return { code, stdout: out.join("\n"), stderr: errors.join("\n") };
  }

  it("prints the overview as one table per status group, worded as the screen", async () => {
    const result = await run(["overview"]);
    expect(result).toMatchObject({ code: 0, stderr: "" });
    const lines = result.stdout.split("\n");
    expect(lines[0]).toBe("Waiting for you (1)");
    expect(lines[1]).toMatch(/^Project\s+Roadmap\s+Queued\s+Changes\s+Waiting\s+Release\s+Doctor\s+CI\s+Quality review\s+Read$/);
    const alpha = lines.find((line) => line.startsWith("example-org/alpha-app")) ?? "";
    expect(alpha.split(/\s{2,}/)).toEqual([
      "example-org/alpha-app",
      expect.stringMatching(/^\S+ \d+\/\d+$/),
      "0",
      "0",
      "2",
      "Release v0.4.1 (2026-11-03)",
      "Doctor OK",
      "CI passed 2026-11-10T10:00:00.000Z",
      "Quality review: none",
      "Read 2026-11-10T11:30:00.000Z",
    ]);
    expect(result.stdout).toContain("example-org/beta-app");
  });

  it("prints a project its observability backend reports unhealthy, with the screen's reason", async () => {
    // Regression: the CLI refused the whole overview as unreadable once any watched project was unhealthy (FR-17).
    const unhealthyReader: CockpitReader = {
      ...FIXTURE_READER,
      readOverview: async (inbox) => {
        const overview = await FIXTURE_READER.readOverview(inbox);
        const beta = overview.groups.flatMap((group) => group.rows).find((row) => row.fullName === "example-org/beta-app");
        if (beta === undefined) throw new Error("the fixture overview lost example-org/beta-app");
        const others = overview.groups.map((group) => ({ ...group, rows: group.rows.filter((row) => row !== beta) })).filter((group) => group.rows.length > 0);
        return { ...overview, groups: [{ status: "broken", rows: [{ ...beta, status: "broken", brokenReasons: ["unhealthy"] }] }, ...others] };
      },
    };
    const unhealthyEndpoint = createMcpEndpoint({ createServer: createCockpitServerFactory({ reader: unhealthyReader, answer: refuseAnswer, send: refuseAnswer, retry: refuseAnswer, promote: refuseAnswer }) });

    const result = await run(["overview"], { fetch: routeTo(unhealthyEndpoint, ctx) });

    expect(result).toMatchObject({ code: 0, stderr: "" });
    expect(result.stdout).toContain(`example-org/beta-app: ${en.overview.brokenReasons.unhealthy}`);
  });

  it("says what waits for a release in the screen's words, and every value with --json (RF-3)", async () => {
    const reads = [freshnessRead("example-org/alpha-app", buildFreshness())];
    const reader: CockpitReader = { ...FIXTURE_READER, readOverview: (inbox) => Promise.resolve(buildFixtureOverview(inbox, reads)) };
    const dueFetch = routeTo(createMcpEndpoint({ createServer: createCockpitServerFactory({ reader, answer: refuseAnswer, send: refuseAnswer, retry: refuseAnswer, promote: refuseAnswer }) }), ctx);

    expect((await run(["overview"], { fetch: dueFetch })).stdout).toContain("Release v0.4.1 (2026-11-03) · 3 changes wait for a release for 9 days · To release");
    expect((await run(["project", "example-org/alpha-app"], { fetch: dueFetch, env: { COCKPIT_URL: URL_VALUE, COCKPIT_TOKEN: token, COCKPIT_LOCALE: "pl" } })).stdout).toContain(
      PL_NOTES.terminal,
    );
    const json = JSON.parse((await run(["project", "example-org/alpha-app", "--json"], { fetch: dueFetch })).stdout) as { project: ProjectAnswer };
    expect(json.project).toMatchObject({
      release: { version: "v0.4.1", lastDeployAt: "2026-11-01T12:10:00Z" },
      unreleased: { prs: 3, isLowerBound: false, items: 2, isItemsLowerBound: false, packages: [], daysSinceRelease: 9 },
      autoDeploy: false,
      releaseDue: true,
      releaseDueReasons: [],
    });
  });

  it("prints the release alone for a server that does not know what waits yet", async () => {
    const json = JSON.parse((await run(["overview", "--json"])).stdout) as { groups: { projects: Record<string, unknown>[] }[] };
    for (const project of json.groups.flatMap((group) => group.projects)) {
      for (const key of ["unreleased", "autoDeploy", "releaseDue", "releaseDueReasons"]) {
        expect(project).toHaveProperty(key);
        delete project[key];
      }
    }
    const older = overviewAnswerSchema.parse(json);
    expect(renderOverview(older, { messages: en, locale: "en", formatTime })).toMatch(/Release v0\.4\.1 \(2026-11-03\) {2,}Doctor OK/);
  });

  it("names the cause when the connection breaks while the answer is read", async () => {
    const broken = () => Promise.resolve(new Response(new ReadableStream({ start: (controller) => { controller.error(new TypeError("terminated")); } }), { headers: { "content-type": "application/json" } }));
    const result = await run(["inbox"], { fetch: broken });

    expect(result).toMatchObject({ code: 1, stdout: "" });
    expect(result.stderr).toContain("terminated");
  });

  it("prints an entry in every answer state the inbox has", async () => {
    // Typed by the inbox's states: a new one without a case here, or without a branch in the CLI, fails.
    const states: Record<AnswerState["kind"], AnswerState> = {
      open: { kind: "open" },
      deferred: { kind: "deferred", issueNumber: 4, issueUrl: null },
      sending: { kind: "sending", answer: "yes" },
      sent: { kind: "sent", answer: "yes", issueNumber: 5, issueUrl: "https://forge.example.test/issues/5", answeredBy: null },
      done: { kind: "done", answer: "no", issueNumber: 6, issueUrl: "https://forge.example.test/issues/6", answeredBy: null },
    };
    const readInbox: CockpitReader["readInbox"] = async () => {
      const inbox = await FIXTURE_READER.readInbox();
      return { ...inbox, rows: inbox.rows.slice(0, 1).flatMap((row) => Object.values(states).map((answer) => ({ ...row, answer }))) };
    };
    const result = await run(["inbox"], {
      fetch: routeTo(createMcpEndpoint({ createServer: createCockpitServerFactory({ reader: { ...FIXTURE_READER, readInbox }, answer: refuseAnswer, send: refuseAnswer, retry: refuseAnswer, promote: refuseAnswer }) }), ctx),
    });

    expect(result).toMatchObject({ code: 0, stderr: "" });
    expect(result.stdout).toContain("Put off · Issue #4");
    expect(result.stdout).toContain("issue #5");
    expect(result.stdout).toContain("issue #6");
  });

  it("prints the inbox entries oldest first with kind, item, age and answer state", async () => {
    const result = await run(["inbox"]);
    expect(result.code).toBe(0);
    const lines = result.stdout.split("\n");
    expect(lines[0]).toBe("Unanswered: 2");
    expect(lines[2]).toMatch(/^Project\s+Entry\s+Kind\s+Item\s+Source\s+Age\s+Answer$/);
    expect(lines[4]).toMatch(/^example-org\/alpha-app\s+Pick the mail provider .+\s+Decision\s+AL-2\s+context\/foundation\/roadmap\.md\s+9 days\s+open$/);
    expect(lines[5]).toMatch(/^example-org\/alpha-app\s+Add the mail key\s+Secret\s+AL-3\s+context\/foundation\/roadmap\.md\s+2 days\s+open$/);
  });

  it("prints one project's facts and entries, any letter case", async () => {
    const result = await run(["project", "Example-Org/Alpha-App"]);
    expect(result.code).toBe(0);
    expect(result.stdout).toMatch(/^Project\s+example-org\/alpha-app$/m);
    expect(result.stdout).toMatch(/^Status\s+Waiting for you$/m);
    expect(result.stdout).toMatch(/^Waiting\s+2$/m);
    expect(result.stdout).toMatch(/^Add the mail key\s+Secret\s+AL-3/m);
  });

  it("speaks Polish with COCKPIT_LOCALE=pl or a Polish terminal, English otherwise", async () => {
    const polish = await run(["inbox"], { env: { COCKPIT_URL: URL_VALUE, COCKPIT_TOKEN: token, COCKPIT_LOCALE: "pl" } });
    expect(polish.stdout.split("\n")[0]).toBe(fillMessage(pl.cli.unanswered, { count: 2 }));
    const terminal = await run(["--help"], { env: { LANG: "pl_PL.UTF-8" } });
    expect(terminal.stdout).toBe(pl.cli.usage);
    const missing = await run(["inbox"], { env: { COCKPIT_LOCALE: "pl" } });
    expect(missing.stderr).toBe(pl.cli.errors.missingUrl);
    expect((await run(["--help"], { env: { LANG: "C.UTF-8" } })).stdout).toBe(en.cli.usage);
  });

  it("prints the tool's data as JSON with --json", async () => {
    const result = await run(["inbox", "--json"]);
    expect(result.code).toBe(0);
    const inbox = JSON.parse(result.stdout) as { unansweredCount: number; entries: { id: string }[] };
    expect(inbox.unansweredCount).toBe(2);
    expect(inbox.entries.map((entry) => entry.id)).toEqual(["oq-1a2b3c", "oq-4d5e6f"]);
  });

  it("never lets a marker or a control character from repository text reach the terminal raw", async () => {
    const hostile = (text: string) => ({ ...FIXTURE_READER, readInbox: async () => {
      const inbox = await FIXTURE_READER.readInbox();
      const [first, ...rest] = inbox.rows;
      if (first === undefined) throw new Error("fixture has no entry");
      return { ...inbox, rows: [{ ...first, entry: { ...first.entry, text } }, ...rest] };
    } });
    const escaping = createMcpEndpoint({ createServer: createCockpitServerFactory({ answer: refuseAnswer, send: refuseAnswer, retry: refuseAnswer, promote: refuseAnswer, reader: hostile(`Clear \u001b[2J screen\u0007 ${HOSTILE_TEXT}`) }) });
    const result = await run(["inbox"], {
      fetch: routeTo(escaping, ctx),
    });
    expect(result.code).toBe(0);
    expect([...result.stdout].filter((char) => char !== "\n" && (char < " " || char === "\u007f"))).toEqual([]);
    expect(result.stdout).toContain("Clear  [2J screen");
  });

  it("refuses to run without a token or an address, naming what is missing", async () => {
    const noToken = await run(["overview"], { env: { COCKPIT_URL: URL_VALUE } });
    expect([noToken.code, noToken.stdout]).toEqual([2, ""]);
    expect(noToken.stderr).toContain("set COCKPIT_TOKEN");
    const noUrl = await run(["overview"], { env: { COCKPIT_TOKEN: token } });
    expect([noUrl.code, noUrl.stdout]).toEqual([2, ""]);
    expect(noUrl.stderr).toContain("COCKPIT_URL");
    const badUrl = await run(["overview", "--url", "ftp://cockpit.example.test"]);
    expect(badUrl).toEqual({ code: 2, stdout: "", stderr: "The address ftp://cockpit.example.test is not a valid http or https URL." });
  });

  it("says COCKPIT refused a revoked token, with no data and no stack", async () => {
    const issued = await issueAccessToken(ctx, { userId, name: "Old terminal", canWrite: false });
    if (!issued.ok) throw new Error(issued.error);
    await revokeAccessToken(ctx, { userId, tokenId: issued.value.id });
    token = issued.value.token;
    const result = await run(["inbox"]);
    expect(result).toEqual({
      code: 1,
      stdout: "",
      stderr: "COCKPIT at http://cockpit.example.test refused the token: it is unknown, revoked or expired. Create a new one on the token page.",
    });
  });

  it("names the address when COCKPIT does not answer", async () => {
    const result = await run(["overview"], {
      fetch: () => Promise.reject(new TypeError("fetch failed", { cause: new Error("connect ECONNREFUSED 127.0.0.1:3000") })),
    });
    expect(result).toEqual({
      code: 1,
      stdout: "",
      stderr: "COCKPIT at http://cockpit.example.test did not answer (connect ECONNREFUSED 127.0.0.1:3000). Check the address and that COCKPIT is running.",
    });
    expect(result.stderr).not.toContain("    at ");
  });

  it("passes on the server's hint for an unknown project", async () => {
    const result = await run(["project", "example-org/omega-app"]);
    expect(result).toEqual({
      code: 1,
      stdout: "",
      stderr: "COCKPIT could not answer get_project: No watched project has that name. get_overview lists the watched projects.",
    });
  });

  it("reports an answer it cannot read instead of printing it", async () => {
    const result = await run(["overview"], { fetch: () => Promise.resolve(new Response("<html>login</html>", { status: 200 })) });
    expect(result).toMatchObject({ code: 1, stdout: "" });
    expect(result.stderr).toContain("cannot read");
  });

  it("prints the usage on --help and refuses an unknown command or option", async () => {
    const help = await run(["--help"]);
    expect(help.code).toBe(0);
    expect(help.stdout).toContain("Usage: cockpit <command>");
    expect(await run([])).toEqual({ code: 2, stdout: "", stderr: "Name a command: overview, inbox or project <owner/name>." });
    expect(await run(["status"])).toEqual({ code: 2, stdout: "", stderr: "Unknown command status. Run cockpit --help to list the commands." });
    expect(await run(["inbox", "--verbose"])).toEqual({ code: 2, stdout: "", stderr: "Unknown option --verbose. Run cockpit --help to list the options." });
    expect(await run(["project"])).toEqual({ code: 2, stdout: "", stderr: "Name the project as owner/name, for example cockpit project example-org/billing." });
  });
});
