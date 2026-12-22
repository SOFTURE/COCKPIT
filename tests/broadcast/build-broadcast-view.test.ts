import { describe, expect, it } from "vitest";
import type { StoredBroadcast, StoredSend } from "../../modules/projects/broadcasts.ts";
import type { StoredFire } from "../../modules/projects/routines.ts";
import { buildBroadcastView, toWatchedIssues } from "../../src/broadcast/build-broadcast-view.ts";

const BROADCAST: StoredBroadcast = {
  id: "b-1",
  title: "Bump the skills package",
  kind: "issue",
  body: "Run the doctor.",
  sentBy: "user-1",
  sentByName: "Ada Example",
  origin: "panel",
  originClient: null,
  createdAt: new Date("2026-11-02T09:00:00Z"),
};

function send(repositoryKey: string, values: Partial<StoredSend>): StoredSend {
  return {
    id: 1,
    broadcastId: "b-1",
    repositoryKey,
    fullName: repositoryKey,
    status: "sent",
    failure: null,
    failureToken: null,
    issueNumber: 4,
    issueUrl: `https://forge.example.test/${repositoryKey}/issues/4`,
    updatedAt: BROADCAST.createdAt,
    dispatchRef: null,
    failureStatus: null,
    runId: null,
    runUrl: null,
    dispatchedAt: null,
    runStatus: null,
    runConclusion: null,
    ...values,
  };
}

describe("buildBroadcastView", () => {
  it("shows sent, done once the scan saw the issue closed, failed with its reason, and sending", () => {
    const view = buildBroadcastView(
      BROADCAST,
      [
        send("example-org/alpha-app", {}),
        send("example-org/beta-app", {}),
        send("example-org/gamma-app", { status: "failed", failure: "label_missing", issueNumber: null, issueUrl: null }),
        send("example-org/delta-app", { status: "creating", issueNumber: null, issueUrl: null }),
        send("example-org/other-app", { broadcastId: "b-2" }),
      ],
      [
        { key: "example-org/alpha-app", issues: [{ number: 4, state: "open", body: "", url: "" }] },
        { key: "example-org/beta-app", issues: [{ number: 3, state: "open" }, { number: 4, state: "closed" }, "garbage"] },
        { key: "example-org/gamma-app", issues: "not a list" },
      ],
    );

    expect(view.sends.map((row) => [row.key, row.state, row.failure])).toEqual([
      ["example-org/alpha-app", "sent", null],
      ["example-org/beta-app", "done", null],
      ["example-org/gamma-app", "failed", "label_missing"],
      ["example-org/delta-app", "sending", null],
    ]);
    expect(view.counts).toEqual({ sending: 1, sent: 1, dispatched: 0, done: 1, failed: 1 });
  });

  it("names the refused token and the last try on a failed send only (#85)", () => {
    const triedAt = new Date("2026-11-02T09:05:00Z");
    const view = buildBroadcastView(
      BROADCAST,
      [
        send("example-org/alpha-app", { status: "failed", failure: "forge_refused", failureToken: "FORGE_EXTRA_TOKENS[1]", issueNumber: null, issueUrl: null, updatedAt: triedAt }),
        send("example-org/beta-app", { status: "failed", failure: "forge_unavailable", issueNumber: null, issueUrl: null, updatedAt: triedAt }),
        send("example-org/gamma-app", { failureToken: "FORGE_TOKEN" }),
      ],
      [],
    );

    expect(view.sends.map((row) => [row.key, row.failureToken, row.failedAt])).toEqual([
      ["example-org/alpha-app", "FORGE_EXTRA_TOKENS[1]", triedAt],
      ["example-org/beta-app", null, triedAt],
      ["example-org/gamma-app", null, null],
    ]);
  });

  it("carries how the broadcast was ordered: the panel, or MCP with or without its client (CT-40)", () => {
    expect(buildBroadcastView(BROADCAST, [], [])).toMatchObject({ origin: "panel", originClient: null });
    expect(buildBroadcastView({ ...BROADCAST, origin: "mcp", originClient: "Example Assistant" }, [], [])).toMatchObject({
      origin: "mcp",
      originClient: "Example Assistant",
    });
    expect(buildBroadcastView({ ...BROADCAST, origin: "mcp", originClient: null }, [], [])).toMatchObject({ origin: "mcp", originClient: null });
  });

  it("shows a workflow broadcast's workflow, no body, and its sends dispatched with their ref and run, or failed with the HTTP status (WD-1)", () => {
    const dispatchedAt = new Date("2026-11-02T09:01:00Z");
    const workflow = { path: ".github/workflows/quality.yml", inputs: { scope: "all" } };
    const view = buildBroadcastView(
      { id: "b-1", title: "Weekly quality review", kind: "workflow", workflow, sentBy: "user-1", sentByName: null, origin: "panel", originClient: null, createdAt: BROADCAST.createdAt },
      [
        send("example-org/alpha-app", { status: "dispatched", issueNumber: null, issueUrl: null, dispatchRef: "main", runId: 900, runUrl: "https://forge.example.test/runs/900", updatedAt: dispatchedAt }),
        send("example-org/beta-app", { status: "failed", failure: "workflow_rejected", failureStatus: 422, issueNumber: null, issueUrl: null }),
        send("example-org/gamma-app", { status: "failed", failure: "dispatch_unknown", issueNumber: null, issueUrl: null }),
      ],
      [],
    );

    expect(view).toMatchObject({ kind: "workflow", body: null, workflow });
    expect(view.sends.map((row) => [row.key, row.state, row.failure, row.failureStatus, row.dispatch])).toEqual([
      ["example-org/alpha-app", "dispatched", null, null, { ref: "main", at: dispatchedAt, run: { state: "queued", url: "https://forge.example.test/runs/900" } }],
      ["example-org/beta-app", "failed", "workflow_rejected", 422, null],
      ["example-org/gamma-app", "failed", "dispatch_unknown", null, null],
    ]);
    expect(view.counts).toEqual({ sending: 0, sent: 0, dispatched: 1, done: 0, failed: 2 });
  });

  it("gives each dispatch the run state the scan read, dated by its dispatch, and counts the runs (WD-3)", () => {
    const workflow = { path: ".github/workflows/quality.yml", inputs: {} };
    const dispatchedAt = new Date("2026-11-02T09:01:00Z");
    const dispatched = (key: string, values: Partial<StoredSend>) =>
      send(key, { status: "dispatched", issueNumber: null, issueUrl: null, dispatchRef: "main", dispatchedAt, updatedAt: new Date("2026-11-02T10:00:00Z"), ...values });
    const runUrl = "https://forge.example.test/runs/900";
    const view = buildBroadcastView(
      { id: "b-1", title: "Weekly quality review", kind: "workflow", workflow, sentBy: "user-1", sentByName: null, origin: "panel", originClient: null, createdAt: BROADCAST.createdAt },
      [
        dispatched("a-looking", {}),
        dispatched("b-queued", { runId: 900, runUrl, runStatus: "queued" }),
        dispatched("c-running", { runId: 900, runUrl, runStatus: "running" }),
        dispatched("d-passed", { runId: 900, runUrl, runStatus: "completed", runConclusion: "success" }),
        dispatched("e-failed", { runId: 900, runUrl, runStatus: "completed", runConclusion: "failure" }),
        dispatched("f-cancelled", { runId: 900, runUrl, runStatus: "completed", runConclusion: "cancelled" }),
        dispatched("g-missing", { runStatus: "missing" }),
        send("h-failed-dispatch", { status: "failed", failure: "workflow_rejected", issueNumber: null, issueUrl: null }),
        send("i-sending", { status: "creating", issueNumber: null, issueUrl: null }),
      ],
      [],
    );

    expect(view.sends.map((row) => [row.key, row.dispatch?.run ?? null])).toEqual([
      ["a-looking", { state: "looking", url: null }],
      ["b-queued", { state: "queued", url: runUrl }],
      ["c-running", { state: "running", url: runUrl }],
      ["d-passed", { state: "passed", url: runUrl }],
      ["e-failed", { state: "failed", url: runUrl }],
      ["f-cancelled", { state: "cancelled", url: runUrl }],
      ["g-missing", { state: "missing", url: null }],
      ["h-failed-dispatch", null],
      ["i-sending", null],
    ]);
    expect(view.sends[0]?.dispatch?.at).toEqual(dispatchedAt);
    expect(view.runCounts).toEqual({ passed: 1, running: 4, failed: 3, cancelled: 1 });
  });

  it("counts no runs for an issue broadcast", () => {
    expect(buildBroadcastView(BROADCAST, [], []).runCounts).toBeNull();
  });

  it("gives an issue broadcast its body and no workflow", () => {
    expect(buildBroadcastView(BROADCAST, [], [])).toMatchObject({ kind: "issue", body: "Run the doctor.", workflow: null });
  });

  it("reads an unknown failure reason as the forge not answering", () => {
    const view = buildBroadcastView(BROADCAST, [send("example-org/alpha-app", { status: "failed", failure: "something_new", issueNumber: null, issueUrl: null })], []);

    expect(view.sends[0]?.failure).toBe("forge_unavailable");
  });

  it("shows the routine fires of each project's issue, and none for an issue without recorded fires (CT-10)", () => {
    const at = BROADCAST.createdAt;
    const fire = (repositoryKey: string, values: Partial<StoredFire>): StoredFire => ({
      id: 1,
      repositoryKey,
      fullName: repositoryKey,
      issueNumber: 4,
      issueUrl: `https://forge.example.test/${repositoryKey}/issues/4`,
      issueTitle: "COCKPIT command: Bump the skills package",
      routineId: 7,
      routineName: "Coordinator",
      status: "sent",
      httpStatus: 200,
      reason: null,
      attempts: 1,
      nextAttemptAt: null,
      sessionUrl: null,
      createdAt: at,
      updatedAt: at,
      ...values,
    });
    const view = buildBroadcastView(
      BROADCAST,
      [send("example-org/alpha-app", {}), send("example-org/beta-app", {}), send("example-org/gamma-app", {})],
      [],
      [
        fire("example-org/alpha-app", {}),
        fire("example-org/beta-app", { status: "failed", httpStatus: 401, reason: "unauthorized" }),
        fire("example-org/beta-app", { issueNumber: 9 }),
      ],
    );

    expect(view.sends.map((row) => row.wake?.fires.map((one) => one.status) ?? null)).toEqual([["sent"], ["failed"], null]);
    expect(view.sends.map((row) => row.wake?.canRetry ?? null)).toEqual([false, true, null]);
  });

  it("tells a project that left the watched list from one watched but not scanned yet", () => {
    const reads = [{ key: "example-org/alpha-app", issues: [{ number: 4, state: "closed" }] }];
    const projects = toWatchedIssues([{ key: "example-org/alpha-app" }, { key: "example-org/beta-app" }], reads);
    const view = buildBroadcastView(BROADCAST, [send("example-org/alpha-app", {}), send("example-org/beta-app", {}), send("example-org/old-app", {})], projects);

    expect(view.sends.map((row) => [row.key, row.isWatched, row.state])).toEqual([
      ["example-org/alpha-app", true, "done"],
      ["example-org/beta-app", true, "sent"],
      ["example-org/old-app", false, "sent"],
    ]);
  });
});
