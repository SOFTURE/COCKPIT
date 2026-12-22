import { describe, expect, it } from "vitest";
import { getMergedChanges } from "../../src/adapters/deploy/merged-changes.ts";

/** Commits made on the main branch one after another, oldest first. */
const onMain = (messages: readonly string[]) => messages.map((message, index) => ({ sha: `c${String(index)}`, message, parents: [`c${String(index - 1)}`] }));
const merge = (number: number, title: string, branch = "feature") => `Merge pull request #${String(number)} from example-org/${branch}\n\n${title}`;

describe("the changes merged since a release", () => {
  it("leaves out the commits a merged branch brought, whose subjects may end in an issue's number", () => {
    const commits = [
      { sha: "a", message: "fix: the scan (#366)", parents: ["base"] },
      { sha: "b", message: "docs: the scan (#366)", parents: ["a"] },
      { sha: "m", message: "Merge pull request #367 from example-org/branch", parents: ["base", "b"] },
      { sha: "s", message: "Add a page (#5)", parents: ["m"] },
    ];
    expect(getMergedChanges(commits)).toEqual({ pullRequests: 2, packageUpdates: 0, hasSecurityFix: false });
  });

  it("counts merge and squash commits once per pull request", () => {
    const messages = [merge(4, "Title"), "Add a page (#5)", "Merge pull request #4 from example-org/branch", "Merge roadmap (#6)", "Merge pull request #7: feat: search"];
    expect(getMergedChanges(onMain(messages)).pullRequests).toBe(4);
  });

  it("skips commits that name no pull request, also a reference past the first line", () => {
    expect(getMergedChanges(onMain(["Fix a typo", "Merge remote-tracking branch 'origin/main'", "Body only\n\nSee (#9)"])).pullRequests).toBe(0);
  });

  it("counts none without commits", () => {
    expect(getMergedChanges([])).toEqual({ pullRequests: 0, packageUpdates: 0, hasSecurityFix: false });
  });

  it("leaves out automation in every shape, so only automation gives 0", () => {
    const messages = [
      merge(10, "docs(roadmap): record the next roadmap"),
      "Merge pull request #11: docs(roadmap): close the roadmap",
      "docs(roadmap): start the roadmap (#12)",
      "docs(roadmap): sync after merge: context/state.json",
      "docs(roadmap): settle the owner's answer (#13)",
    ];
    expect(getMergedChanges(onMain(messages))).toEqual({ pullRequests: 0, packageUpdates: 0, hasSecurityFix: false });
  });

  it("counts a change that only mentions the roadmap", () => {
    expect(getMergedChanges(onMain([merge(14, "fix(roadmap): read a wrapped line"), "docs: the roadmap page (#15)"])).pullRequests).toBe(2);
  });

  it("tells the package-update routine's pull requests apart by title or branch", () => {
    const messages = [
      merge(20, "chore(deps): bump SOFTURE packages (2026-11-24)"),
      "chore(deps): bump SOFTURE packages (2026-11-25) (#21)",
      merge(22, "Nightly bump", "claude/bump-softure-2026-11-26"),
      merge(23, "chore(deps): bump another library"),
    ];
    expect(getMergedChanges(onMain(messages))).toEqual({ pullRequests: 1, packageUpdates: 3, hasSecurityFix: false });
  });

  it.each([
    ["security: escape the title (#30)", true],
    ["fix(security): escape the title (#30)", true],
    [merge(30, "Send the security headers"), true],
    ["Merge pull request #30: fix: Security review", true],
    ["fix: the insecurity of a label (#30)", false],
    ["feat: search (#30)", false],
    // The branch's name is not the title.
    [merge(30, "feat: search", "security-search"), false],
    ["Tighten security without a pull request", false],
  ])("reads %j as a security fix: %s", (message, expected) => {
    expect(getMergedChanges(onMain([message])).hasSecurityFix).toBe(expected);
  });
});
