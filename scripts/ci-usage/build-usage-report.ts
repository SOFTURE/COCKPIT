// The weekly CI usage report: pure functions over what the forge answers, so the workflow needs no `npm ci`.

/** A job of one workflow run, as the report counts it. */
export type UsageJob = {
  workflow: string;
  job: string;
  event: string;
  runner: string;
  minutes: number;
  isRerun: boolean;
};

export type UsageRow = Omit<UsageJob, "minutes" | "isRerun"> & { jobs: number; minutes: number; reruns: number };

export type UsageReport = {
  since: Date;
  until: Date;
  budgetMinutes: number;
  totalMinutes: number;
  /** Minutes on runners that are not GitHub's standard ones: those cost money also in a public repository. */
  paidMinutes: number;
  rows: UsageRow[];
  findings: string[];
};

type WorkflowRun = { id: number; path: string; event: string };

/** GitHub's standard runners, free in a public repository. Larger runners and other providers carry other labels. */
const STANDARD_RUNNER = /^(?:ubuntu|windows|macos)-(?:latest|slim|\d+(?:\.\d+)?)(?:-arm)?$/;

const MS_PER_MINUTE = 60_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getList(body: unknown, key: string): Record<string, unknown>[] {
  const list = isRecord(body) ? body[key] : undefined;
  if (!Array.isArray(list)) throw new Error(`The forge's answer has no list "${key}"`);
  return list.filter(isRecord);
}

/** `.github/workflows/ci.yml` → `ci.yml`; `dynamic/github-code-scanning/codeql` → `github-code-scanning/codeql`. */
function getWorkflowName(path: string): string {
  return path.replace(/^(?:\.github\/workflows|dynamic)\//, "");
}

export function parseRuns(body: unknown): WorkflowRun[] {
  return getList(body, "workflow_runs").map(({ id, path, event }) => {
    if (typeof id !== "number" || typeof path !== "string" || typeof event !== "string") {
      throw new Error(`A workflow run without an id, a path or an event: ${JSON.stringify({ id, path, event })}`);
    }
    return { id, path, event };
  });
}

/** The jobs of one run that used a runner. A skipped job and one still running have no minutes to count. */
export function parseJobs(body: unknown, run: WorkflowRun): UsageJob[] {
  return getList(body, "jobs").flatMap((job) => {
    if (job.conclusion === "skipped") return [];
    if (typeof job.started_at !== "string" || typeof job.completed_at !== "string") return [];
    const minutes = (Date.parse(job.completed_at) - Date.parse(job.started_at)) / MS_PER_MINUTE;
    if (Number.isNaN(minutes)) throw new Error(`A job of run ${run.id} has an unreadable start or end time`);
    return [
      {
        workflow: getWorkflowName(run.path),
        job: String(job.name),
        event: run.event,
        runner: Array.isArray(job.labels) && job.labels.length > 0 ? job.labels.join(", ") : "unknown",
        // A job cancelled while it waited for a runner can end "before" it started.
        minutes: Math.max(0, minutes),
        isRerun: typeof job.run_attempt === "number" && job.run_attempt > 1,
      },
    ];
  });
}

function groupJobs(jobs: UsageJob[]): UsageRow[] {
  const rows = new Map<string, UsageRow>();
  for (const { workflow, job, event, runner, minutes, isRerun } of jobs) {
    const key = JSON.stringify([workflow, job, event, runner]);
    const row = rows.get(key) ?? { workflow, job, event, runner, jobs: 0, minutes: 0, reruns: 0 };
    row.jobs += 1;
    row.minutes += minutes;
    row.reruns += isRerun ? 1 : 0;
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.minutes - a.minutes);
}

function sumMinutes(jobs: UsageJob[]): number {
  return jobs.reduce((total, { minutes }) => total + minutes, 0);
}

type ReportInput = { jobs: UsageJob[]; since: Date; until: Date; weeklyBudgetMinutes: number };

/** The budget is weekly; a report over another number of days gets its share of it. */
export function buildUsageReport({ jobs, since, until, weeklyBudgetMinutes }: ReportInput): UsageReport {
  const days = (until.getTime() - since.getTime()) / (24 * 60 * MS_PER_MINUTE);
  const budgetMinutes = (weeklyBudgetMinutes * days) / 7;
  const totalMinutes = sumMinutes(jobs);
  const paidMinutes = sumMinutes(jobs.filter(({ runner }) => !STANDARD_RUNNER.test(runner)));
  const findings = [
    ...(totalMinutes > budgetMinutes
      ? [`CI used ${formatMinutes(totalMinutes)} job minutes, over the budget of ${formatMinutes(budgetMinutes)}.`]
      : []),
    ...(paidMinutes > 0
      ? [`${formatMinutes(paidMinutes)} job minutes ran on runners that are not GitHub's standard ones, so they may be billed.`]
      : []),
  ];
  return { since, until, budgetMinutes, totalMinutes, paidMinutes, rows: groupJobs(jobs), findings };
}

function formatMinutes(minutes: number): string {
  return minutes.toFixed(1);
}

function formatDay(date: Date): string {
  return date.toISOString().slice(0, 16).replace("T", " ");
}

/** A job name can hold a `|` (a matrix value), which would end the table cell. */
function formatCell(text: string): string {
  return text.replaceAll("|", "\\|");
}

export function formatUsageReport(report: UsageReport): string {
  const { since, until, budgetMinutes, totalMinutes, paidMinutes, rows, findings } = report;
  return [
    "## CI usage",
    "",
    `${formatDay(since)} to ${formatDay(until)} UTC: **${formatMinutes(totalMinutes)} job minutes**, budget ${formatMinutes(budgetMinutes)}, on runners that may be billed ${formatMinutes(paidMinutes)}.`,
    "",
    ...(findings.length > 0 ? findings.map((finding) => `- **Finding:** ${finding}`) : ["No finding."]),
    "",
    "| Workflow | Job | Event | Runner | Jobs | Reruns | Minutes | Share |",
    "| --- | --- | --- | --- | ---: | ---: | ---: | ---: |",
    ...rows.map((row) => {
      const share = totalMinutes > 0 ? Math.round((100 * row.minutes) / totalMinutes) : 0;
      const names = [row.workflow, row.job, row.event, row.runner].map(formatCell).join(" | ");
      return `| ${names} | ${row.jobs} | ${row.reruns} | ${formatMinutes(row.minutes)} | ${share}% |`;
    }),
    "",
  ].join("\n");
}
