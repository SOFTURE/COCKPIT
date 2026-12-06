// COCKPIT's compact badge cluster (the owner's word, 2026-12-06): attention states in full, the rest folded into `OK: N`.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { CompactBadges, getSummaryHint, getSummaryTone, isAttentionTone, splitCompactBadges, type CompactBadgeItem } from "../../src/shell/compact-badges.tsx";

const EN = getMessages("en").compactBadges;
const PL = getMessages("pl").compactBadges;

const DONE: CompactBadgeItem = { key: "done", tone: "success", text: "Released", attributes: { "data-release": "released" } };
const ALSO_DONE: CompactBadgeItem = { key: "also-done", tone: "success", text: "CI passed" };
const NEUTRAL: CompactBadgeItem = { key: "neutral", tone: "default", text: "Roadmap active" };
const UNKNOWN: CompactBadgeItem = { key: "unknown", tone: "muted", text: "Doctor pending" };
const WAITING: CompactBadgeItem = { key: "waiting", tone: "warning", text: "Waiting 2", title: "2 unanswered" };
const FAILED: CompactBadgeItem = { key: "failed", tone: "danger", text: "CI failed" };

describe("splitting the states", () => {
  it("counts only warning and danger as needing attention", () => {
    expect(["success", "default", "muted", "info", "warning", "danger"].filter((tone) => isAttentionTone(tone as CompactBadgeItem["tone"]))).toEqual(["warning", "danger"]);
  });

  it("shows the attention states in their order and folds the quiet ones in theirs", () => {
    const split = splitCompactBadges([DONE, WAITING, NEUTRAL, FAILED, UNKNOWN]);
    expect(split.shown.map((item) => item.key)).toEqual(["waiting", "failed"]);
    expect(split.folded.map((item) => item.key)).toEqual(["done", "neutral", "unknown"]);
  });

  it("leaves a single quiet state as itself", () => {
    expect(splitCompactBadges([WAITING, DONE])).toEqual({ shown: [WAITING, DONE], folded: [] });
  });

  it("folds nothing when every state needs attention, and has nothing for no state", () => {
    expect(splitCompactBadges([WAITING, FAILED]).folded).toEqual([]);
    expect(splitCompactBadges([])).toEqual({ shown: [], folded: [] });
  });
});

describe("the summary", () => {
  it("reads green when any folded state is done, otherwise muted", () => {
    expect(getSummaryTone([NEUTRAL, DONE])).toBe("success");
    expect(getSummaryTone([NEUTRAL, UNKNOWN])).toBe("muted");
  });

  it("names the folded states in its hint", () => {
    expect(getSummaryHint([DONE, NEUTRAL, UNKNOWN])).toBe("Released, Roadmap active, Doctor pending");
  });

  it("says OK and the count in both languages", () => {
    expect(EN.summary).toBe("OK: {count}");
    expect(PL.summary).toBe("OK: {count}");
  });
});

describe("the badges", () => {
  it("renders the attention badges in full and one summary badge last", () => {
    const markup = renderToStaticMarkup(<CompactBadges items={[DONE, WAITING, ALSO_DONE, NEUTRAL]} copy={EN} />);
    expect([...markup.matchAll(/data-slot="result-badge"/g)]).toHaveLength(2);
    expect(markup.indexOf('title="2 unanswered"')).toBeLessThan(markup.indexOf("data-badge-summary"));
    expect(markup).toMatch(/data-badge-summary="3" data-tone="success" title="Released, CI passed, Roadmap active"/);
    expect(markup).toContain("OK: 3");
  });

  it("keeps every folded state in the row for screen readers, with its state attribute", () => {
    const markup = renderToStaticMarkup(<CompactBadges items={[DONE, ALSO_DONE]} copy={EN} />);
    expect(markup).toContain('<span class="sr-only">: folded states <span data-folded-badge="" data-tone="success" title="Released" data-release="released">Released</span>, <span data-folded-badge="" data-tone="success" title="CI passed">CI passed</span></span>');
  });

  it("renders a single quiet state as its own badge with its hint", () => {
    const markup = renderToStaticMarkup(<CompactBadges items={[DONE]} copy={EN} />);
    expect(markup).toMatch(/data-slot="result-badge"[^>]*data-release="released" data-tone="success" title="Released"/);
    expect(markup).not.toContain("data-badge-summary");
  });

  it("renders nothing for no state", () => {
    expect(renderToStaticMarkup(<CompactBadges items={[]} copy={EN} />)).toBe("");
  });
});
