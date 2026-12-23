import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const WORKFLOWS_DIR = ".github/workflows";

/** Every `uses:` reference in the repository's workflows, with the file it is in. */
function getActionReferences(): { file: string; reference: string }[] {
  return readdirSync(WORKFLOWS_DIR)
    .filter((file) => file.endsWith(".yml") || file.endsWith(".yaml"))
    .flatMap((file) => {
      const text = readFileSync(join(WORKFLOWS_DIR, file), "utf8");
      return [...text.matchAll(/^\s*(?:-\s*)?uses:\s*(\S+)/gm)].map((match) => ({ file, reference: match[1] ?? "" }));
    });
}

/** A local action needs no pin; every other one names a full commit SHA, which a moved tag cannot change. */
function isPinned(reference: string): boolean {
  return reference.startsWith("./") || /@[0-9a-f]{40}$/.test(reference);
}

/** The actions pinned to more than one commit, each with its references: a bump that missed a workflow or a job. */
function getActionsWithSeveralPins(references: string[]): string[][] {
  const pinsByAction = new Map<string, Set<string>>();
  for (const reference of references) {
    const action = reference.split("@")[0] ?? "";
    pinsByAction.set(action, (pinsByAction.get(action) ?? new Set<string>()).add(reference));
  }
  return [...pinsByAction.values()].filter((pins) => pins.size > 1).map((pins) => [...pins]);
}

describe("GitHub Actions references", () => {
  it("finds the workflows' actions", () => {
    expect(getActionReferences().length).toBeGreaterThan(0);
  });

  it("pins every action to a full commit SHA", () => {
    expect(getActionReferences().filter(({ reference }) => !isPinned(reference))).toEqual([]);
  });

  it("pins each action to one commit in every workflow", () => {
    expect(getActionsWithSeveralPins(getActionReferences().map(({ reference }) => reference))).toEqual([]);
  });
});
