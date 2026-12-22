// Text from watched repositories has no length limit, and the pages, the MCP tools and the scan all parse it on one
// event loop: every parser reads a long hostile line in linear time. Each input took seconds with a quadratic pattern;
// the budget is far above what a linear one needs, so a slow machine does not fail it.
import { describe, expect, it } from "vitest";
import { findLogFailureCodes, parseFailureCodes } from "../../src/doctor/parse-failure-codes.ts";
import { stripDeferralMarker } from "../../src/inbox/answer-facts.tsx";
import { getEntrySummary } from "../../src/inbox/entry-summary.ts";
import { parseRoadmap, parseStatus } from "../../src/roadmap/parse-roadmap.ts";
import { renderInlineMarkdown } from "../../src/shell/inline-markdown.tsx";

const LENGTH = 200_000;
const BUDGET_MS = 1_000;
const GAP = `a${" ".repeat(LENGTH)}b`;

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
  ["the doctor's codes", () => parseFailureCodes(GAP)],
  ["a doctor log line", () => findLogFailureCodes(`context-doctor failure codes: ${GAP}`)],
];

describe("parsing hostile repository text", () => {
  it.each(CASES)("stays linear for %s", (_name, parse) => {
    const started = performance.now();
    parse();
    expect(performance.now() - started).toBeLessThan(BUDGET_MS);
  });
});
