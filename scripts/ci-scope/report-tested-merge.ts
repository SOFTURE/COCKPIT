// `node scripts/ci-scope/report-tested-merge.ts`: writes the step output `is-tested-merge` and the reason to the job
// summary. A failed read fails this step, which leaves the output empty, so CI runs in full. Runs without `npm ci`,
// so it imports nothing from node_modules. Run by .github/workflows/ci.yml on a push to master.
import { appendFileSync } from "node:fs";
import { findTestedMerge } from "./find-tested-merge.ts";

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

const { isTested, reason } = await findTestedMerge({
  repository,
  branch: getRequiredEnv("GITHUB_REF_NAME"),
  sha: getRequiredEnv("GITHUB_SHA"),
  getJson,
});
const text = isTested ? `The other jobs are skipped: ${reason}` : `Full run: ${reason}`;

process.stdout.write(`${text}\n`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `is-tested-merge=${String(isTested)}\n`);
