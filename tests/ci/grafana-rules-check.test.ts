import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const CI_WORKFLOW = readFileSync(".github/workflows/ci.yml", "utf8");

/** The `run:` commands of one job of the workflow, in order. */
function getJobRunCommands(workflow: string, job: string): string[] {
  const start = workflow.indexOf(`\n  ${job}:\n`);
  if (start === -1) return [];
  const rest = workflow.slice(start + job.length + 5);
  const nextJob = rest.search(/\n {2}[a-z][a-z0-9-]*:\n/);
  const body = nextJob === -1 ? rest : rest.slice(0, nextJob);
  return [...body.matchAll(/^\s+(?:- )?run: (.+)$/gm)].map((match) => (match[1] ?? "").trim());
}

describe("Grafana alert rules check in CI", () => {
  it("checks ops/grafana/rules.json in the gates job", () => {
    expect(getJobRunCommands(CI_WORKFLOW, "gates")).toContain("npx softure-observability grafana check");
  });

  it("keeps the rules where @softure-ai/observability reads them by default", () => {
    const rules = JSON.parse(readFileSync("ops/grafana/rules.json", "utf8")) as { folder?: { uid?: string } };
    expect(rules.folder?.uid).toBe("cockpit");
  });
});
