import { describe, expect, it } from "vitest";
import { en } from "../../messages/en.ts";
import { buildBroadcastView } from "../../src/broadcast/build-broadcast-view.ts";
import { findBroadcastAnswer, toBroadcastListAnswer } from "../../src/mcp/broadcast-reads.ts";
import { buildFixtureBroadcasts, HOSTILE_TEXT, MCP_BROADCAST_ID, PANEL_BROADCAST_ID } from "./cockpit-fixture.ts";

const COPY = en.broadcast;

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
          runCounts: null,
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
          runCounts: null,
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
    const answer = findBroadcastAnswer(view, COPY);
    if (!answer.ok) throw new Error(answer.error);
    expect(answer.value).toMatchObject({ id: MCP_BROADCAST_ID, body: "Run the doctor after the bump.", origin: "mcp", originClient: "Desk assistant" });
    expect(answer.value.sends).toEqual([
      {
        project: "example-org/alpha-app",
        watched: true,
        state: "sent",
        issue: { number: 7, url: "https://forge.example.test/example-org/alpha-app/issues/7" },
        failure: null,
        failedAt: null,
        dispatch: null,
        routineFires: [
          { routine: "Coordinator", status: "sent", httpStatus: 200, reason: null, at: "2026-11-09T08:01:05.000Z", nextAttemptAt: null },
          { routine: "Reviewer", status: "failed", httpStatus: 500, reason: HOSTILE_TEXT, at: "2026-11-09T08:04:00.000Z", nextAttemptAt: null },
        ],
        canRetryFire: true,
      },
      {
        project: "example-org/beta-app",
        watched: true,
        state: "done",
        issue: { number: 3, url: "https://forge.example.test/example-org/beta-app/issues/3" },
        failure: null,
        failedAt: null,
        dispatch: null,
        routineFires: [],
        canRetryFire: false,
      },
      { project: "example-org/delta-app", watched: true, state: "sending", issue: null, failure: null, failedAt: null, dispatch: null, routineFires: [], canRetryFire: false },
      {
        project: "example-org/gamma-app",
        watched: true,
        state: "failed",
        issue: null,
        failure: { code: "forge_refused", text: COPY.failures.forge_refused, token: "Fine-grained token", httpStatus: null },
        failedAt: "2026-11-09T08:02:00.000Z",
        dispatch: null,
        routineFires: [],
        canRetryFire: false,
      },
    ]);
  });

  it("marks a project no longer watched and offers no retry of its fire", () => {
    const fixture = buildFixtureBroadcasts().find((broadcast) => broadcast.id === MCP_BROADCAST_ID);
    if (fixture === undefined) throw new Error("no fixture broadcast");
    const answer = findBroadcastAnswer({ ...fixture, sends: fixture.sends.map((send) => ({ ...send, isWatched: false })) }, COPY);
    if (!answer.ok) throw new Error(answer.error);
    expect(answer.value.sends.map((send) => [send.watched, send.canRetryFire])).toEqual(fixture.sends.map(() => [false, false]));
  });

  it("says how a dispatched workflow's run ended, on the send and in the counts", () => {
    const at = new Date("2026-11-02T09:01:00Z");
    const url = "https://forge.example.test/example-org/alpha-app/actions/runs/900";
    const view = buildBroadcastView(
      { id: "b-1", title: "Release", kind: "workflow", workflow: { path: ".github/workflows/release.yml", inputs: {} }, sentBy: "user-1", sentByName: "Ada Example", origin: "panel", originClient: null, createdAt: at },
      [
        {
          id: 1, broadcastId: "b-1", repositoryKey: "example-org/alpha-app", fullName: "example-org/alpha-app", status: "dispatched", failure: null, failureToken: null, issueNumber: null, issueUrl: null, updatedAt: at,
          dispatchRef: "main", failureStatus: null, runId: 900, runUrl: url, dispatchedAt: at, runStatus: "completed", runConclusion: "failure",
        },
      ],
      [],
    );
    const answer = findBroadcastAnswer(view, COPY);

    expect(answer.ok && answer.value).toMatchObject({
      counts: { dispatched: 1, failed: 0 },
      runCounts: { passed: 0, running: 0, failed: 1, cancelled: 0 },
      sends: [{ state: "dispatched", dispatch: { ref: "main", at: at.toISOString(), run: { state: "failed", url } } }],
    });
  });

  it("names the permission a refused dispatch needs, not the one of a refused issue", () => {
    const at = new Date("2026-11-02T09:01:00Z");
    const view = buildBroadcastView(
      { id: "b-1", title: "Release", kind: "workflow", workflow: { path: ".github/workflows/release.yml", inputs: {} }, sentBy: "user-1", sentByName: "Ada Example", origin: "panel", originClient: null, createdAt: at },
      [
        {
          id: 1, broadcastId: "b-1", repositoryKey: "example-org/alpha-app", fullName: "example-org/alpha-app", status: "failed", failure: "forge_refused", failureToken: null, issueNumber: null, issueUrl: null, updatedAt: at,
          dispatchRef: "main", failureStatus: 403, runId: null, runUrl: null, dispatchedAt: null, runStatus: null, runConclusion: null,
        },
      ],
      [],
    );
    const answer = findBroadcastAnswer(view, COPY);

    expect(answer.ok && answer.value.sends[0]?.failure).toEqual({ code: "forge_refused", text: COPY.dispatchRefused, token: null, httpStatus: 403 });
  });

  it("refuses a broadcast that does not exist", () => {
    expect(findBroadcastAnswer(null, COPY)).toEqual({ ok: false, error: "mcp.broadcast_unknown" });
  });
});
