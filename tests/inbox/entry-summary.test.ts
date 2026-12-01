// The readable inbox: an owner entry's long line becomes a short row title, the dialog's text without the repeated item
// ID, and the roadmap it was carried over from.
import { describe, expect, it } from "vitest";
import { getEntrySummary, MAX_TITLE_LENGTH } from "../../src/inbox/entry-summary.ts";

describe("an owner entry's summary", () => {
  it("takes the first clause as the title and drops the item prefix and the carried-over tail from the text", () => {
    const summary = getEntrySummary(
      "**AL-12**: turn the digest on: in the mail provider verify the domain; set `MAIL_KEY` (carried over from alpha-v2)",
      "AL-12",
    );
    expect(summary).toEqual({
      title: "Turn the digest on",
      body: "Turn the digest on: in the mail provider verify the domain; set `MAIL_KEY`",
      origin: "alpha-v2",
      steps: ["In the mail provider verify the domain", "Set `MAIL_KEY`"],
      reference: null,
    });
  });

  it("drops the item named again at the end of the text", () => {
    expect(getEntrySummary("after the batch's deploy, a free draft of a reel shows the other colours (RM-5)", "RM-5")).toEqual({
      title: "After the batch's deploy",
      body: "After the batch's deploy, a free draft of a reel shows the other colours",
      origin: null,
      steps: null,
      reference: null,
    });
  });

  it("keeps a qualifier after the item in the title", () => {
    expect(getEntrySummary("**AL-21** (optional): to show health from monitoring, set `HEALTH_URL`", "AL-21").title).toBe(
      "To show health from monitoring (optional)",
    );
  });

  it("ignores a comma inside a code span when it looks for the first clause", () => {
    expect(getEntrySummary("AL-3: set `A,B` in the settings page, then press Test", "AL-3").title).toBe("Set `A,B` in the settings page");
  });

  it("uses the opening words cut at a word when the first clause is too short", () => {
    const text = `ship it, ${"then check every project and its routine ".repeat(4)}`;
    const { title } = getEntrySummary(text, null);
    expect(title.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
    expect(title.endsWith("…")).toBe(true);
    expect(title.startsWith("Ship it, then check every project")).toBe(true);
  });

  it("keeps a prefix that names another item and a text without a clause as they are", () => {
    expect(getEntrySummary("**BE-4**: approve the plan", "AL-1")).toEqual({ title: "**BE-4**: approve the plan", body: "**BE-4**: approve the plan", origin: null, steps: null, reference: null });
    expect(getEntrySummary("Start the queued roadmap later", null)).toEqual({
      title: "Start the queued roadmap later",
      body: "Start the queued roadmap later",
      origin: null,
      steps: null,
      reference: null,
    });
  });

  it("falls back to the whole text when nothing is left after the prefix", () => {
    expect(getEntrySummary("**AL-1**: ", "AL-1")).toEqual({ title: "**AL-1**:", body: "**AL-1**:", origin: null, steps: null, reference: null });
  });

  it("reads a long owner step as a title, numbered steps and a reference", () => {
    const summary = getEntrySummary(
      "Owner step: reviewer account for the directory: upload `content/reviewer-vault/` to a bucket with a read-only key, set the `REVIEWER_VAULT_*` values, run `npm run reviewer -- --email=<reviewer address> --days=30`, give the printed password in the submission, and remove the account after the review (`docs/deployment.md`, Owner steps 13) (VC-17).",
      "VC-17",
    );
    expect(summary.title).toBe("Reviewer account for the directory");
    expect(summary.steps).toEqual([
      "Upload `content/reviewer-vault/` to a bucket with a read-only key",
      "Set the `REVIEWER_VAULT_*` values",
      "Run `npm run reviewer -- --email=<reviewer address> --days=30`",
      "Give the printed password in the submission",
      "Remove the account after the review",
    ]);
    expect(summary.reference).toBe("`docs/deployment.md`, Owner steps 13");
    expect(summary.body).not.toContain("VC-17");
    expect(summary.body).not.toContain("docs/deployment.md");
  });

  it("does not take a category label as the title", () => {
    expect(getEntrySummary("Owner check: the digest arrives in the inbox on Monday", null).title).toBe("The digest arrives in the inbox on Monday");
    expect(getEntrySummary("owner decision: keep the old export", null).title).toBe("Keep the old export");
  });

  it("keeps a sentence with one comma as prose", () => {
    expect(getEntrySummary("If the probe fails, rotate the key", null).steps).toBeNull();
  });

  it("ignores separators inside code spans and parentheses when it looks for steps", () => {
    expect(getEntrySummary("set it up: run `a; b` first; then press Save (the button, top right)", null).steps).toEqual([
      "Run `a; b` first",
      "Press Save (the button, top right)",
    ]);
  });

  it("drops the item named again before a full stop and keeps a parenthesis without a path in the text", () => {
    const summary = getEntrySummary("approve the plan (the short one) (AL-4).", "AL-4");
    expect(summary.body).toBe("Approve the plan (the short one)");
    expect(summary.reference).toBeNull();
  });
});
