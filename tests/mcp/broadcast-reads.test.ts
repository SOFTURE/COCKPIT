import { describe, expect, it } from "vitest";
import { en } from "../../messages/en.ts";
import { findBroadcastAnswer, toBroadcastListAnswer } from "../../src/mcp/broadcast-reads.ts";
import { buildFixtureBroadcasts, HOSTILE_TEXT, MCP_BROADCAST_ID, PANEL_BROADCAST_ID } from "./cockpit-fixture.ts";

const FAILURES = en.broadcast.failures;

describe("toBroadcastListAnswer", () => {
  it("lists the broadcasts newest first with origin, sender, sent-at and counts per state", () => {
    expect(toBroadcastListAnswer(buildFixtureBroadcasts())).toEqual({
      total: 2,
      broadcasts: [
        {
          id: MCP_BROADCAST_ID,
          title: "Bump the skills package",
          kind: "issue",
          workflow: null,
          origin: "mcp",
          originClient: "Desk assistant",
          sentBy: "Ada Example",
          sentAt: "2026-11-09T08:00:00.000Z",
          counts: { sending: 1, sent: 1, dispatched: 0, done: 1, failed: 1 },
        },
        {
          id: PANEL_BROADCAST_ID,
          title: "Rotate the forge token",
          kind: "issue",
          workflow: null,
          origin: "panel",
          originClient: null,
          sentBy: "Ada Example",
          sentAt: "2026-11-02T08:00:00.000Z",
          counts: { sending: 0, sent: 1, dispatched: 0, done: 0, failed: 0 },
        },
      ],
    });
  });

  it("returns at most `limit` broadcasts and still counts them all", () => {
    const answer = toBroadcastListAnswer(buildFixtureBroadcasts(), 1);
    expect(answer.total).toBe(2);
    expect(answer.broadcasts.map((broadcast) => broadcast.id)).toEqual([MCP_BROADCAST_ID]);
  });

  it("answers an empty list when nothing was broadcast", () => {
    expect(toBroadcastListAnswer([])).toEqual({ total: 0, broadcasts: [] });
  });
});

describe("findBroadcastAnswer", () => {
  it("answers each project's send in every state, with the issue, the failure and the routine fires", () => {
    const view = buildFixtureBroadcasts().find((broadcast) => broadcast.id === MCP_BROADCAST_ID) ?? null;
    const answer = findBroadcastAnswer(view, FAILURES);
    if (!answer.ok) throw new Error(answer.error);
    expect(answer.value).toMatchObject({ id: MCP_BROADCAST_ID, body: "Run the doctor after the bump.", origin: "mcp", originClient: "Desk assistant" });
    expect(answer.value.sends).toEqual([
      {
        project: "example-org/alpha-app",
        state: "sent",
        issue: { number: 7, url: "https://forge.example.test/example-org/alpha-app/issues/7" },
        failure: null,
        failedAt: null,
        routineFires: [
          { routine: "Coordinator", status: "sent", httpStatus: 200, reason: null, at: "2026-11-09T08:01:05.000Z", nextAttemptAt: null },
          { routine: "Reviewer", status: "failed", httpStatus: 500, reason: HOSTILE_TEXT, at: "2026-11-09T08:04:00.000Z", nextAttemptAt: null },
        ],
        canRetryFire: true,
      },
      {
        project: "example-org/beta-app",
        state: "done",
        issue: { number: 3, url: "https://forge.example.test/example-org/beta-app/issues/3" },
        failure: null,
        failedAt: null,
        routineFires: [],
        canRetryFire: false,
      },
      { project: "example-org/delta-app", state: "sending", issue: null, failure: null, failedAt: null, routineFires: [], canRetryFire: false },
      {
        project: "example-org/gamma-app",
        state: "failed",
        issue: null,
        failure: { code: "forge_refused", text: FAILURES.forge_refused, token: "Fine-grained token" },
        failedAt: "2026-11-09T08:02:00.000Z",
        routineFires: [],
        canRetryFire: false,
      },
    ]);
  });

  it("refuses a broadcast that does not exist", () => {
    expect(findBroadcastAnswer(null, FAILURES)).toEqual({ ok: false, error: "mcp.broadcast_unknown" });
  });
});
