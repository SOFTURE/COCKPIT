# Research: ci-cost-budget

## Today
- The scan (`src/scan/`) reads each project's newest runs on the main branch only; no minutes, no cost.
- `@softure-ai/ci-usage` 0.2.0 classifies runners, holds the price list and the billed minutes of a job. Its collector
  reads every run of a period on every report, and cannot keep its cache in a database.
- The overview answers both the screen and `get_overview` (`src/overview/`, `src/mcp/answers.ts`).

## Findings
- **A rerun lists jobs twice.** With `filter=all`, a "re-run failed jobs" attempt lists the jobs that were not run again
  under new ids, with their first start time and runner. Seen on a run of this repository: 10 jobs listed, 6 ran. The
  package counts all 10. The key that holds is name, start time and runner.
- **Ubicloud has a billing API.** `GET /project/{id}/billing/invoice/current` (bearer token, permission `Project:billing`)
  answers the running month: `subtotal`, `discount`, `credit`, `tax`, `total` in USD and the line items with a
  `resource_type` (`GitHubRunnerMinutes` and others). Source: the provider's published OpenAPI file and server code.
  The package's README says there is none.
- The current invoice starts at the end of the last issued one, so in the first hours of a month it can still cover the
  month before.
- **GitHub's included usage is money.** 12 USD a month on the free plans, 18 USD on Pro and Team, per account; standard
  runners are free in public repositories, and for Dependabot and Pages everywhere.
- A run can be rerun for 30 days, so an old run can cost this month. `updated_at` moves with a rerun.
- The list of runs answers at most 1,000 per query.

## Risks
- Request budget (NFR-2): listing by window instead of by day, and reading the jobs of a run once, keeps a quiet pass at
  one or two requests a project.
- An incomplete read shows too little cost; the screen must say so.
