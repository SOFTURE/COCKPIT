// `node scripts/ci-usage/report-usage.ts`: measures this repository's CI usage, prints the report and adds it to the
// job summary. With REPORT_FINDINGS=true a finding opens one issue, or comments on the one still open. Runs without
// `npm ci`, so it imports nothing from node_modules. Run by .github/workflows/ci-usage.yml.
import { appendFileSync } from "node:fs";
import { buildUsageReport, formatUsageReport, parseJobs, parseRuns } from "./build-usage-report.ts";

const FINDING_TITLE = "CI usage: the weekly measurement has a finding";
const FINDING_AUTHOR = "github-actions[bot]";
const PAGE_SIZE = 100;
/** The forge lists at most this many runs for one filter, so a longer list would be silently short. */
const MAX_LISTED_RUNS = 1000;
const PARALLEL_READS = 8;
const MAX_DAYS = 31;

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`The environment variable ${name} is missing`);
  return value;
}

function getNumberEnv(name: string, max: number): number {
  const value = Number(getRequiredEnv(name));
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new Error(`${name} must be a whole number from 1 to ${max}`);
  }
  return value;
}

const repositoryUrl = `${process.env.GITHUB_API_URL ?? "https://api.github.com"}/repos/${getRequiredEnv("GITHUB_REPOSITORY")}`;
const token = getRequiredEnv("GITHUB_TOKEN");

async function callForge(path: string, body?: Record<string, string>): Promise<unknown> {
  const method = body ? "POST" : "GET";
  const response = await fetch(`${repositoryUrl}${path}`, {
    method,
    headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}` },
    ...(body && { body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new Error(`${method} ${path} answered HTTP ${response.status}`);
  return response.json();
}

async function getRuns(since: Date, until: Date) {
  const created = encodeURIComponent(`${since.toISOString()}..${until.toISOString()}`);
  const runs = new Map<number, ReturnType<typeof parseRuns>[number]>();
  for (let page = 1; ; page += 1) {
    const body = await callForge(`/actions/runs?created=${created}&per_page=${PAGE_SIZE}&page=${page}`);
    const pageRuns = parseRuns(body);
    for (const run of pageRuns) runs.set(run.id, run);
    if (runs.size >= MAX_LISTED_RUNS) throw new Error(`${MAX_LISTED_RUNS} runs or more in this period: measure fewer days`);
    if (pageRuns.length < PAGE_SIZE) return [...runs.values()];
  }
}

/** Every attempt's jobs (`filter=all`): a rerun costs minutes too. */
async function getJobs(run: ReturnType<typeof parseRuns>[number]) {
  const jobs = [];
  for (let page = 1; ; page += 1) {
    const body = await callForge(`/actions/runs/${run.id}/jobs?filter=all&per_page=${PAGE_SIZE}&page=${page}`);
    const listed = (body as { jobs?: unknown[] }).jobs?.length ?? 0;
    jobs.push(...parseJobs(body, run));
    if (listed < PAGE_SIZE) return jobs;
  }
}

async function getAllJobs(runs: Awaited<ReturnType<typeof getRuns>>) {
  const jobs = [];
  for (let start = 0; start < runs.length; start += PARALLEL_READS) {
    jobs.push(...(await Promise.all(runs.slice(start, start + PARALLEL_READS).map(getJobs))).flat());
  }
  return jobs;
}

/** One open issue carries every finding until somebody closes it, so a busy month is not four issues. */
async function reportFinding(text: string): Promise<void> {
  const author = encodeURIComponent(FINDING_AUTHOR);
  const open = await callForge(`/issues?state=open&creator=${author}&per_page=${PAGE_SIZE}`);
  const existing = (open as { number: number; title: string }[]).find(({ title }) => title === FINDING_TITLE);
  if (existing) await callForge(`/issues/${existing.number}/comments`, { body: text });
  else await callForge("/issues", { title: FINDING_TITLE, body: text });
}

const days = getNumberEnv("DAYS", MAX_DAYS);
const weeklyBudgetMinutes = getNumberEnv("WEEKLY_BUDGET_MINUTES", 1_000_000);
const until = new Date();
const since = new Date(until.getTime() - days * 24 * 60 * 60 * 1000);

const jobs = await getAllJobs(await getRuns(since, until));
const report = buildUsageReport({ jobs, since, until, weeklyBudgetMinutes });
const text = formatUsageReport(report);

process.stdout.write(`${text}\n`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
for (const finding of report.findings) process.stdout.write(`::warning title=CI usage::${finding}\n`);
if (report.findings.length > 0 && process.env.REPORT_FINDINGS === "true") await reportFinding(text);
