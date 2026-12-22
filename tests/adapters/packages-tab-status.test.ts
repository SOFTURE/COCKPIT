// BD-4: a project's Packages tab status (ok, attention, unknown) and its group's status (the worst project wins).
import { describe, expect, it } from "vitest";
import { getPackagesTabStatus } from "../../src/adapters/packages/packages-tab-status.ts";
import type { HeldPackage, PackageUpdate, PackageVersion } from "../../src/adapters/packages/packages-state.ts";
import type { PackagesView } from "../../src/adapters/packages/packages-view.ts";
import { getGroupTabStatus } from "../../src/shell/grouped-tabs.ts";

const CURRENT: PackageVersion = { name: "@softure-ai/auth", locked: "0.2.23", latest: "0.2.23" };
const BEHIND: PackageVersion = { name: "@softure-ai/skills", locked: "0.35.0", latest: "0.36.0" };
const MERGED: PackageUpdate = { kind: "pull", number: 50, url: "https://forge.example.test/example-org/a/pull/50", state: "merged", at: "2026-11-24T03:00:00Z", checks: "none", failingCheck: null };

function view({ packages = [CURRENT], held = [], update = MERGED }: { packages?: PackageVersion[]; held?: HeldPackage[] | null; update?: PackageUpdate }): PackagesView {
  return { kind: "state", state: { packages, held, update } };
}

describe("a project's Packages tab status", () => {
  it("is ok when every package is current, nothing is held and the last update merged", () => {
    expect(getPackagesTabStatus(view({}))).toBe("ok");
  });

  it("is ok with no update yet, a closed update, or an unreadable hold list", () => {
    expect(getPackagesTabStatus(view({ update: { kind: "none" } }))).toBe("ok");
    expect(getPackagesTabStatus(view({ update: { ...MERGED, state: "closed" } }))).toBe("ok");
    expect(getPackagesTabStatus(view({ held: null }))).toBe("ok");
  });

  it("needs attention when one package is behind", () => {
    expect(getPackagesTabStatus(view({ packages: [CURRENT, BEHIND] }))).toBe("attention");
  });

  it("needs attention when a package is held", () => {
    expect(getPackagesTabStatus(view({ held: [{ package: "@softure-ai/ui", issue: "SOFTURE/AI#123", since: "2026-11-20" }] }))).toBe("attention");
  });

  it("needs attention when the last update failed or is still open", () => {
    expect(getPackagesTabStatus(view({ update: { ...MERGED, state: "open", checks: "failed", failingCheck: "e2e" } }))).toBe("attention");
    expect(getPackagesTabStatus(view({ update: { ...MERGED, state: "open", checks: "running" } }))).toBe("attention");
  });

  it("is unknown, never ok, when a version or the last update could not be read, unless something needs attention", () => {
    expect(getPackagesTabStatus(view({ packages: [CURRENT, { ...CURRENT, latest: null }] }))).toBe("unknown");
    expect(getPackagesTabStatus(view({ packages: [{ ...CURRENT, locked: null }] }))).toBe("unknown");
    expect(getPackagesTabStatus(view({ packages: [{ ...CURRENT, locked: "file:../auth" }] }))).toBe("unknown");
    expect(getPackagesTabStatus(view({ update: { kind: "unknown" } }))).toBe("unknown");
    expect(getPackagesTabStatus(view({ packages: [BEHIND, { ...CURRENT, latest: null }] }))).toBe("attention");
  });

  it("is unknown when the read failed, and when there is nothing to read (not a Node project)", () => {
    expect(getPackagesTabStatus({ kind: "unknown", reason: "manifest_unreadable" })).toBe("unknown");
    expect(getPackagesTabStatus({ kind: "none" })).toBe("unknown");
  });
});

describe("a group's tab status", () => {
  it("needs attention when any project does", () => {
    expect(getGroupTabStatus(["ok", "unknown", "attention"])).toBe("attention");
  });

  it("is ok when no project needs attention and one is ok", () => {
    expect(getGroupTabStatus(["unknown", "ok"])).toBe("ok");
  });

  it("stays unknown when every project is unknown, and when the group is empty", () => {
    expect(getGroupTabStatus(["unknown", "unknown"])).toBe("unknown");
    expect(getGroupTabStatus([])).toBe("unknown");
  });
});
