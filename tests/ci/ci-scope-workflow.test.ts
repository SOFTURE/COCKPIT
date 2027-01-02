import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { SKIPPABLE_JOBS } from "../../scripts/ci-scope/find-tested-merge.ts";
import { APP_ONLY_JOBS } from "../../scripts/ci-scope/is-skills-only-change.ts";

type Step = { id?: string; if?: string; run?: string; "continue-on-error"?: boolean };
type Job = { needs?: string; if?: string; outputs?: Record<string, string>; steps: Step[] };

const { jobs } = parse(readFileSync(".github/workflows/ci.yml", "utf8")) as { jobs: Record<string, Job> };
const NOT_TESTED = "needs.context-doctor.outputs.is-tested-merge != 'true'";
const NOT_SKILLS_ONLY = "needs.context-doctor.outputs.is-skills-only != 'true'";

describe("the jobs ci.yml may skip", () => {
  it("are exactly the ones the decision checks, and only on its plain yes", () => {
    const conditional = Object.entries(jobs).filter(([, job]) => job.if !== undefined);
    expect(conditional.map(([name]) => name).sort()).toEqual([...SKIPPABLE_JOBS].sort());
    for (const [name, job] of conditional) {
      const isAppOnly = APP_ONLY_JOBS.some((candidate) => candidate === name);
      expect(job.needs).toBe("context-doctor");
      // `!cancelled()` runs the job also after a red doctor; a skipped required check would count as passed.
      expect(job.if).toBe(`\${{ !cancelled() && ${NOT_TESTED}${isAppOnly ? ` && ${NOT_SKILLS_ONLY}` : ""} }}`);
    }
  });

  it("are decided by a step that never turns the doctor red", () => {
    expect(jobs["context-doctor"]?.steps.find(({ id }) => id === "scope")).toMatchObject({
      if: "github.event_name != 'workflow_dispatch'",
      run: "node scripts/ci-scope/report-ci-scope.ts",
      "continue-on-error": true,
    });
    expect(jobs["context-doctor"]?.outputs).toEqual({
      "is-tested-merge": "${{ steps.scope.outputs.is-tested-merge }}",
      "is-skills-only": "${{ steps.scope.outputs.is-skills-only }}",
    });
  });
});
