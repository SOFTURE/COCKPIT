import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const CI_WORKFLOW = readFileSync(".github/workflows/ci.yml", "utf8");
const ROADMAP_SYNC_WORKFLOW_PATH = ".github/workflows/roadmap-sync.yml";
const CI_USAGE_WORKFLOW = readFileSync(".github/workflows/ci-usage.yml", "utf8");
const WORKFLOW_CONFIG = JSON.parse(readFileSync("context/workflow.json", "utf8")) as {
  worktree?: { syncPush?: string };
};
const LOCKFILE: unknown = JSON.parse(readFileSync("package-lock.json", "utf8"));

/** The @softure-ai/skills version the lockfile resolves; the doctor in CI must run this same version. */
function getLockedSkillsVersion(lockfile: unknown): string {
  const packages = (lockfile as { packages?: Record<string, { version?: string }> }).packages ?? {};
  return packages["node_modules/@softure-ai/skills"]?.version ?? "";
}

/** Every @softure-ai/skills version the workflow pins for `npx --package`. */
function getPinnedSkillsVersions(workflow: string): string[] {
  return [...workflow.matchAll(/@softure-ai\/skills@([0-9][^\s"']*)/g)].map((match) => match[1] ?? "");
}

describe("context-doctor check in CI", () => {
  it("runs the @softure-ai/skills version the lockfile resolves", () => {
    const locked = getLockedSkillsVersion(LOCKFILE);
    expect(locked).not.toBe("");
    expect(getPinnedSkillsVersions(CI_WORKFLOW)).toEqual([locked]);
  });
});

describe("roadmap-sync workflow", () => {
  const workflow = existsSync(ROADMAP_SYNC_WORKFLOW_PATH) ? readFileSync(ROADMAP_SYNC_WORKFLOW_PATH, "utf8") : "";

  it("runs the roadmap sync with the @softure-ai/skills version the lockfile resolves", () => {
    expect(workflow).toContain("softure-skills roadmap-sync --push");
    expect(getPinnedSkillsVersions(workflow)).toEqual([getLockedSkillsVersion(LOCKFILE)]);
  });

  it("pushes over SSH with the deploy key secret, which the MASTER ruleset lets bypass its checks", () => {
    expect(workflow).toContain("ssh-key: ${{ secrets.ROADMAP_SYNC_DEPLOY_KEY }}");
    expect(workflow).toContain("DEPLOY_KEY: ${{ secrets.ROADMAP_SYNC_DEPLOY_KEY }}");
    expect(WORKFLOW_CONFIG.worktree?.syncPush).toBe("deploy-key");
  });

  it("leaves CI to the push itself instead of a dispatch, and asks for read access only", () => {
    expect(workflow).not.toContain("/dispatches");
    expect(workflow).not.toMatch(/^\s+actions: write/m);
    expect(workflow).not.toMatch(/^\s+contents: write/m);
    expect(CI_WORKFLOW).toMatch(/^\s+push:\n\s+branches: \[master\]/m);
  });
});

describe("ci-usage workflow", () => {
  const workflow = parse(CI_USAGE_WORKFLOW) as {
    on: Record<string, unknown>;
    permissions: Record<string, string>;
    jobs: Record<string, { "runs-on": string }>;
  };

  it("runs the usage report with the @softure-ai/skills version the lockfile resolves", () => {
    expect(CI_USAGE_WORKFLOW).toContain("softure-skills ci-usage --issue");
    expect(getPinnedSkillsVersions(CI_USAGE_WORKFLOW)).toEqual([getLockedSkillsVersion(LOCKFILE)]);
  });

  it("runs once a week and on demand, never on a push or a pull request", () => {
    expect(Object.keys(workflow.on).sort()).toEqual(["schedule", "workflow_dispatch"]);
    expect(workflow.on.schedule).toEqual([{ cron: "17 6 * * 1" }]);
  });

  it("is one job on the smallest runner that can write issues only", () => {
    expect(Object.values(workflow.jobs).map((job) => job["runs-on"])).toEqual(["ubuntu-slim"]);
    expect(workflow.permissions).toEqual({ contents: "read", actions: "read", issues: "write" });
  });
});
