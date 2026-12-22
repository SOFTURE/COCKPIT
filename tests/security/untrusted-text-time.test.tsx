// Text from watched repositories has no length limit, and the pages, the MCP tools and the scan all parse it on one
// event loop: every parser reads a long hostile line in linear time. Each input took seconds with a quadratic pattern;
// the budget is far above what a linear one needs, so a slow machine does not fail it.
import { describe, expect, it } from "vitest";
import { parseDeploymentRows } from "../../src/adapters/deploy/release-report.ts";
import { getRequiredNames } from "../../src/adapters/deploy/required-secrets.ts";
import { findLogFailureCodes, parseFailureCodes } from "../../src/doctor/parse-failure-codes.ts";
import { stripDeferralMarker } from "../../src/inbox/answer-facts.tsx";
import { getEntrySummary } from "../../src/inbox/entry-summary.ts";
import { toAlertState } from "../../src/monitoring/read-alert-states.ts";
import { buildPlanBoard } from "../../src/plan/build-plan-board.ts";
import { buildRoadmapView } from "../../src/roadmap/build-roadmap-view.ts";
import { parseRoadmap, parseStatus } from "../../src/roadmap/parse-roadmap.ts";
import { renderInlineMarkdown } from "../../src/shell/inline-markdown.tsx";
import { createStateFixture } from "../support/state-fixture.ts";

const LENGTH = 200_000;
const BUDGET_MS = 1_000;
const GAP = `a${" ".repeat(LENGTH)}b`;

const viewRoadmap = (value: string) =>
  buildRoadmapView({ target: { kind: "active", slug: "a", path: "context/x.md", title: null, status: null, startCondition: null, done: 0, total: 0, stateItems: [] }, file: { ok: true, value } });
const createDeploymentRow = (run: string) =>
  `<!-- softure-deploy:deployments -->\n| 2026-11-10 09:12 | ✅ deployed | production | — | — | ✅ success | ${run} |\n<!-- /softure-deploy:deployments -->`;

const buildBoard = (count: number) => {
  const { active_roadmap: roadmap, ...state } = createStateFixture();
  if (roadmap === null) {
    throw new Error("buildBoard: the fixture has no roadmap");
  }
  const [item] = roadmap.items;
  const items = Array.from({ length: count }, (_, index) => ({ ...item, id: `AB-${String(index)}`, status: "ready" }));
  const key = "example-org/alpha-app";
  return buildPlanBoard({
    projects: [{ key, fullName: key, groupId: null }],
    reads: [{ key, state: { ...state, active_roadmap: { ...roadmap, items } }, issues: [] }],
    filter: { kind: "all" },
  });
};

const CASES: ReadonlyArray<readonly [string, () => unknown]> = [
  ["an entry with a run of spaces", () => getEntrySummary(GAP, "AL-1")],
  ["an entry with a run of slashes in a parenthesis", () => getEntrySummary(`(${"/".repeat(LENGTH)}`, "AL-1")],
  ["an entry with many carried-over notes", () => getEntrySummary("(carried over from ".repeat(LENGTH / 20), null)],
  ["a deferred entry with a run of spaces", () => stripDeferralMarker(GAP)],
  ["inline text with a run of brackets", () => renderInlineMarkdown("[".repeat(LENGTH))],
  ["inline text with many unfinished links", () => renderInlineMarkdown("[a](https://".repeat(LENGTH / 12))],
  ["a roadmap item heading", () => parseRoadmap(`### AB-1: ${GAP}`)],
  ["a roadmap order label", () => parseRoadmap(`> - ${"(".repeat(LENGTH)}: text`)],
  ["a roadmap frontmatter field", () => parseRoadmap(`---\nkey: ${GAP}\n---\n`)],
  ["a roadmap status", () => parseStatus(`ready ${"(".repeat(LENGTH)}`)],
  ["a roadmap item heading with a line separator", () => parseRoadmap(`### AB-1: ${" ".repeat(LENGTH)}x\ry`)],
  ["a roadmap field with a line separator", () => parseRoadmap(`### AB-1: t\n- **a:** ${" ".repeat(LENGTH)}x\u2028y`)],
  ["a roadmap order with a line separator", () => parseRoadmap(`> - ${" ".repeat(LENGTH)}x\ry: z`)],
  ["a roadmap of goal lines", () => parseRoadmap("**Goal** x\n".repeat(LENGTH / 11))],
  ["a roadmap of goal headings", () => parseRoadmap("## Goal\n".repeat(LENGTH / 8))],
  ["a roadmap field with many continuation lines", () => parseRoadmap(`### AB-1: t\n- **a:** b\n${"  x\n".repeat(LENGTH / 4)}`)],
  ["a roadmap field written many times", () => viewRoadmap(`### AB-1: t\n${Array.from({ length: LENGTH / 20 }, (_, index) => `- **a:**\n  - v${String(index)}`).join("\n")}`)],
  ["a compose file with a run of dollars", () => getRequiredNames("$".repeat(LENGTH))],
  ["a deployment row with many unfinished links", () => parseDeploymentRows(createDeploymentRow("](https://x".repeat(LENGTH / 10)))],
  ["a doctor log line that repeats the marker", () => findLogFailureCodes(`${"context-doctor failure codes: x".repeat(LENGTH / 31)}\ry`)],
  ["an entry whose item is longer than a pattern may be", () => getEntrySummary("Do it (AL-1).", "A".repeat(LENGTH))],
  ["a roadmap field of labels", () => viewRoadmap(`### AB-1: t\n- **x:** ${"**a:**".repeat(LENGTH)}`)],
  ["a board of one roadmap with many items", () => buildBoard(LENGTH / 4)],
  ["a Grafana state name", () => toAlertState(`${GAP}!`)],
  ["the doctor's codes", () => parseFailureCodes(GAP)],
  ["a doctor log line", () => findLogFailureCodes(`context-doctor failure codes: ${GAP}`)],
];

describe("parsing hostile repository text", () => {
  it.each(CASES)("stays linear for %s", (_name, parse) => {
    // The process's own CPU time: a busy machine makes the clock run on, never this.
    const started = process.cpuUsage();
    parse();
    const { user, system } = process.cpuUsage(started);
    expect((user + system) / 1000).toBeLessThan(BUDGET_MS);
  });

  it("still shows every item of the large board", () => {
    expect(buildBoard(3_000).columns.reduce((sum, column) => sum + column.count, 0)).toBe(3_000);
  });
});
