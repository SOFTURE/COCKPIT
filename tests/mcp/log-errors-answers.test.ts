// GH-4: the MCP overview and project answers carry each project's log errors of the last 24 hours as the Production
// tab shows them: null without a logs source, the count with its window and link, or unknown with the reason.
import { describe, expect, it } from "vitest";
import type { StoredAdapterRead } from "../../modules/adapters/reads.ts";
import { buildInbox } from "../../src/inbox/build-inbox.ts";
import { toOverviewAnswer, toProjectDetailAnswer } from "../../src/mcp/answers.ts";
import { buildOverview } from "../../src/overview/build-overview.ts";
import { createStateFixture } from "../support/state-fixture.ts";
import { FIXTURE_NOW, FIXTURE_CI_USAGE } from "./cockpit-fixture.ts";

const READ_AT = new Date("2026-11-10T11:30:00Z");
const EXPLORE_URL = "https://grafana.example.test/explore?schemaVersion=1&orgId=1&panes=%7B%7D";
const NAMES = ["none", "counted", "unknown"] as const;

const ADAPTER_READS: readonly StoredAdapterRead[] = [
  { key: "example-org/counted", adapter: "observability", status: "value", value: { kind: "healthy", rules: 2 }, readAt: READ_AT },
  { key: "example-org/counted", adapter: "logs", status: "value", value: { count: 12, windowHours: 24, exploreUrl: EXPLORE_URL }, readAt: READ_AT },
  { key: "example-org/unknown", adapter: "logs", status: "unknown", reason: "logs_unavailable", readAt: READ_AT },
];

function buildLogsOverview() {
  const state = createStateFixture({ owner_queue: [] });
  return buildOverview({
    projects: NAMES.map((name) => ({ key: `example-org/${name}`, fullName: `example-org/${name}` })),
    reads: NAMES.map((name) => ({
      key: `example-org/${name}`,
      status: "ok" as const,
      issuesStatus: "ok" as const,
      state,
      issues: [],
      readAt: READ_AT,
      lastGoodAt: READ_AT,
      failureDetail: null,
    })),
    facts: [],
    adapterReads: ADAPTER_READS,
    unansweredByKey: new Map(),
    now: FIXTURE_NOW,
  });
}

describe("log errors in the MCP answers (GH-4)", () => {
  const overview = buildLogsOverview();
  const inbox = buildInbox([], FIXTURE_NOW, "Europe/Warsaw");

  it("answers each project's log errors in the overview, for every kind", () => {
    const projects = toOverviewAnswer(overview, FIXTURE_CI_USAGE).groups.flatMap((group) => group.projects);
    expect(Object.fromEntries(projects.map((project) => [project.project, project.logErrors]))).toEqual({
      "example-org/none": null,
      "example-org/counted": { kind: "counted", count: 12, window: "24h", link: EXPLORE_URL },
      "example-org/unknown": { kind: "unknown", reason: "logs_unavailable" },
    });
  });

  it("carries the count in one project's detail and never makes the project broken", () => {
    const detail = toProjectDetailAnswer(overview, inbox, "example-org/counted");
    expect(detail.ok && detail.value.project.logErrors).toEqual({ kind: "counted", count: 12, window: "24h", link: EXPLORE_URL });
    expect(detail.ok && detail.value.project.status).not.toBe("broken");
    expect(detail.ok && detail.value.project.health).toEqual({ kind: "healthy", rules: 2 });
  });
});
