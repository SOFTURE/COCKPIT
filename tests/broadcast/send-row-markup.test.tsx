// A Broadcast project row (CT-23): a row with two or more controls shows one inline control plus the row menu on its
// actions line; a row with one control keeps it inline, with no menu. The menu's items are pinned by the menu's
// trigger only here (its content renders once opened); opening and running them is in the Broadcast e2e.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import type { SendView } from "../../src/broadcast/build-broadcast-view.ts";
import { SendRow } from "../../src/broadcast/send-row.tsx";
import type { IssueWake } from "../../src/routines/wake-view.ts";

const MESSAGES = getMessages("en");
const AT = new Date("2026-11-25T21:04:00Z");
const ACTIONS = { retryFire: () => Promise.resolve(), retrySend: () => Promise.resolve() };

function wake(canRetry: boolean): IssueWake {
  return {
    repositoryKey: "example-org/alpha-app",
    issueNumber: 4,
    fires: [{ routineName: null, status: canRetry ? "no_routine" : "sent", httpStatus: null, reason: null, at: AT, nextAttemptAt: null, sessionUrl: null }],
    canRetry,
  };
}

function send(overrides: Partial<SendView>): SendView {
  return {
    key: "example-org/alpha-app",
    fullName: "example-org/alpha-app",
    isWatched: true,
    state: "sent",
    issueNumber: 4,
    issueUrl: "https://forge.example.test/example-org/alpha-app/issues/4",
    failure: null,
    failureToken: null,
    failedAt: null,
    failureStatus: null,
    dispatch: null,
    wake: null,
    ...overrides,
  };
}

function render(view: SendView, kind: "issue" | "workflow" = "issue", canRetrySend = true): string {
  return renderToStaticMarkup(
    <ul>
      <SendRow broadcastId="b-1" send={view} kind={kind} messages={MESSAGES} actions={ACTIONS} canRetrySend={canRetrySend} formatTime={() => "21:04"} />
    </ul>,
  );
}

/** The actions line of the right column: from its opening tag to the end of the row. */
function actionsLine(markup: string): string {
  const start = markup.indexOf('data-slot="list-entry-actions"');
  expect(start).toBeGreaterThanOrEqual(0);
  return markup.slice(start);
}

/** How many controls the line holds: links, buttons (the menu's trigger counts as one) and nothing else. */
function countControls(line: string): number {
  return (line.match(/<(a|button)\b/g) ?? []).length;
}

describe("a broadcast project row", () => {
  it("keeps the Issue link inline and puts Retry the fire in the menu when both are there", () => {
    const line = actionsLine(render(send({ wake: wake(true) })));
    expect(countControls(line)).toBe(2);
    const issueLink = /<a [^>]*href="https:\/\/forge\.example\.test\/example-org\/alpha-app\/issues\/4"[^>]*>/.exec(line)?.[0] ?? "";
    expect(issueLink).toContain('rel="noreferrer"');
    expect(issueLink).toContain('target="_blank"');
    expect(line).toContain("Issue #4");
    expect(line).toContain('aria-label="More actions for example-org/alpha-app"');
    expect(line).toContain('data-slot="row-actions-menu-trigger"');
    // The fire's Retry is not on the row itself.
    expect(line).not.toContain("Retry waking");
    // The inline control comes first, the menu's button after it, in the theme row's menu slot (CT-26).
    expect(line.indexOf("Issue #4")).toBeLessThan(line.indexOf('data-slot="list-entry-menu"'));
    expect(line.slice(line.indexOf('data-slot="list-entry-menu"'))).toContain('data-slot="row-actions-menu-trigger"');
  });

  it("keeps Retry send inline and the Issue and the fire in the menu when all three are there", () => {
    const line = actionsLine(render(send({ state: "sending", wake: wake(true) })));
    expect(countControls(line)).toBe(2);
    expect(line).toContain('aria-label="Retry example-org/alpha-app"');
    expect(line).toContain('<input type="hidden" name="broadcastId" value="b-1"/>');
    expect(line).toContain('<input type="hidden" name="repository" value="example-org/alpha-app"/>');
    expect(line).not.toContain("Issue #4");
    expect(line).toContain('data-slot="row-actions-menu-trigger"');
  });

  it("keeps a single Issue link inline, with no menu", () => {
    const line = actionsLine(render(send({ wake: wake(false) })));
    expect(countControls(line)).toBe(1);
    expect(line).toContain("Issue #4");
    expect(line).not.toContain('data-slot="row-actions-menu-trigger"');
  });

  it("keeps a single Retry send inline on a failed project, with no menu", () => {
    const line = actionsLine(
      render(send({ state: "failed", issueNumber: null, issueUrl: null, failure: "label_missing", failedAt: AT })),
    );
    expect(countControls(line)).toBe(1);
    expect(line).toContain('aria-label="Retry example-org/alpha-app"');
    expect(line).not.toContain('data-slot="row-actions-menu-trigger"');
  });

  it("hides Retry send from a member who may not retry the broadcast's sends (#319)", () => {
    const markup = render(send({ state: "failed", issueNumber: null, issueUrl: null, failure: "label_missing", failedAt: AT }), "issue", false);
    expect(markup).not.toContain('data-slot="list-entry-actions"');
    expect(markup).not.toContain("Retry example-org/alpha-app");
  });

  it("keeps a single Retry fire inline as its form, with no menu", () => {
    const line = actionsLine(render(send({ issueUrl: null, wake: wake(true) })));
    expect(countControls(line)).toBe(1);
    expect(line).toContain('aria-label="Retry waking example-org/alpha-app for issue #4"');
    expect(line).toContain('<input type="hidden" name="repositoryKey" value="example-org/alpha-app"/>');
    expect(line).toContain('<input type="hidden" name="issueNumber" value="4"/>');
    expect(line).not.toContain('data-slot="row-actions-menu-trigger"');
  });

  it("has no actions line when there is nothing to do, and keeps the send line's selector", () => {
    const markup = render(send({ issueNumber: null, issueUrl: null }));
    expect(markup).not.toContain('data-slot="list-entry-actions"');
    expect(markup).toContain("data-send-line");
    expect(markup).toContain('data-send-row="example-org/alpha-app"');
  });

  it("shows a dispatched send's ref, time and run link, with no control (WD-1)", () => {
    const markup = render(
      send({ state: "dispatched", issueNumber: null, issueUrl: null, dispatch: { ref: "main", at: AT, run: { state: "queued", url: "https://forge.example.test/runs/900" } } }),
      "workflow",
    );
    expect(markup).toContain('data-send-state="dispatched"');
    expect(markup).toContain(">Dispatched<");
    expect(markup).toContain("Dispatched on main 21:04");
    expect(markup).toContain('href="https://forge.example.test/runs/900"');
    expect(markup).not.toContain('data-slot="list-entry-actions"');
  });

  it.each([
    ["looking", null, "Looking for the run", "muted", true],
    ["queued", "https://forge.example.test/runs/900", "Queued", "muted", true],
    ["running", "https://forge.example.test/runs/900", "Running", "muted", true],
    ["passed", "https://forge.example.test/runs/900", "Passed", "success", false],
    ["failed", "https://forge.example.test/runs/900", "Failed", "danger", false],
    ["cancelled", "https://forge.example.test/runs/900", "Cancelled", "muted", false],
    ["missing", null, "No run found", "danger", false],
  ] as const)("shows a dispatch's %s run beside the send state, with its link when known (WD-3)", (state, url, word, tone, isSpinning) => {
    const markup = render(send({ state: "dispatched", issueNumber: null, issueUrl: null, dispatch: { ref: "main", at: AT, run: { state, url } } }), "workflow");
    const badge = /<span[^>]*data-dispatch-run="[a-z]+"[^>]*>.*?<\/span>(?=<\/span>)/.exec(markup)?.[0] ?? "";
    expect(badge).toContain(`data-dispatch-run="${state}"`);
    expect(badge).toContain(`data-tone="${tone}"`);
    expect(badge).toContain(`>${word}<`);
    expect(badge.includes('data-spinning="true"')).toBe(isSpinning);
    expect(markup).toContain("Dispatched on main 21:04");
    if (url === null) {
      expect(markup).not.toContain("Open the run");
    } else {
      expect(markup).toContain(`href="${url}"`);
    }
  });

  it("names a failed dispatch's reason, HTTP status and token, with Retry inline (WD-1)", () => {
    const failed = { state: "failed", issueNumber: null, issueUrl: null, failedAt: AT } as const;
    const rejected = render(send({ ...failed, failure: "workflow_rejected", failureStatus: 422 }), "workflow");
    expect(rejected).toContain("The forge turned the dispatch down");
    expect(rejected).toContain("HTTP 422 · Last tried 21:04");
    expect(actionsLine(rejected)).toContain('aria-label="Retry example-org/alpha-app"');

    const refused = render(send({ ...failed, failure: "forge_refused", failureStatus: 403, failureToken: "FORGE_TOKEN" }), "workflow");
    expect(refused).toContain("needs Actions read and write");
    expect(refused).toContain("HTTP 403 · Refused token: FORGE_TOKEN · Last tried 21:04");
  });

  it("offers no Retry in a project no longer watched and says why, keeping the Issue link", () => {
    const failed = render(send({ isWatched: false, state: "failed", issueNumber: null, issueUrl: null, failure: "label_missing", failedAt: AT }));
    expect(failed).toContain(MESSAGES.broadcast.errors.retry_not_watched);
    expect(failed).not.toContain('data-slot="list-entry-actions"');

    const unfired = render(send({ isWatched: false, wake: wake(true) }));
    expect(unfired).toContain(MESSAGES.broadcast.errors.retry_not_watched);
    expect(countControls(actionsLine(unfired))).toBe(1);
    expect(actionsLine(unfired)).toContain("Issue #4");
  });

  it("says nothing about watching where there is nothing to retry", () => {
    expect(render(send({ isWatched: false, wake: wake(false) }))).not.toContain("data-send-unwatched");
    expect(render(send({ state: "failed", issueNumber: null, issueUrl: null, failure: "label_missing", failedAt: AT }))).not.toContain("data-send-unwatched");
  });
});
