// `node scripts/ci-scope/report-ci-scope.ts`: decides which ci.yml jobs have something to show for this event, writes the
// step outputs `is-tested-merge` (a push) and `is-skills-only` (a pull request), and the reason to the job summary. A
// failure leaves the outputs empty, so CI runs in full. The checkout holds the commit and its parents. Runs without
// `npm ci`, so it imports nothing from node_modules. Run by .github/workflows/ci.yml.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { findTestedMerge } from "./find-tested-merge.ts";
import { APP_ONLY_JOBS, findOtherChange, type Side } from "./is-skills-only-change.ts";

const READ_TIMEOUT_MS = 20_000;

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`The environment variable ${name} is missing`);
  return value;
}

const repository = getRequiredEnv("GITHUB_REPOSITORY");
const repositoryUrl = `${process.env.GITHUB_API_URL ?? "https://api.github.com"}/repos/${repository}`;
const token = getRequiredEnv("GITHUB_TOKEN");

async function getJson(path: string): Promise<unknown> {
  const response = await fetch(`${repositoryUrl}${path}`, {
    headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(READ_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`GET ${path} answered HTTP ${response.status}`);
  return response.json();
}

function runGit(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

/** The first file of the checked-out commit's change that is not the skills' own; for a merge, against the base. */
function findOtherChangeAtHead(): string | null {
  const changedFiles = runGit("diff", "--name-only", "--no-renames", "-z", "HEAD^1", "HEAD").split("\0").filter(Boolean);
  const readFile = (side: Side, path: string) => runGit("show", `${side === "before" ? "HEAD^1" : "HEAD"}:${path}`);
  return findOtherChange({ changedFiles, readFile });
}

function report(outputs: Record<string, boolean>, text: string): void {
  process.stdout.write(`${text}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  const lines = Object.entries(outputs).map(([name, value]) => `${name}=${String(value)}\n`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, lines.join(""));
}

const otherChange = findOtherChangeAtHead();
if (getRequiredEnv("GITHUB_EVENT_NAME") === "pull_request") {
  const text = otherChange === null ? `Only the skills and context/ change: no ${APP_ONLY_JOBS.join(", ")}` : `Full run: ${otherChange} changes`;
  report({ "is-skills-only": otherChange === null }, text);
} else {
  const { isTested, reason } = await findTestedMerge({
    repository,
    branch: getRequiredEnv("GITHUB_REF_NAME"),
    sha: getRequiredEnv("GITHUB_SHA"),
    optionalJobs: otherChange === null ? APP_ONLY_JOBS : [],
    getJson,
  });
  report({ "is-tested-merge": isTested }, isTested ? `Only context-doctor runs: ${reason}` : `Full run: ${reason}`);
}
