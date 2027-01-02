---
change_id: ci-cost-budget
title: "The month's CI usage and cost of every project, against a budget"
status: archived
roadmap_item: null
branch: claude/nice-hypatia-dip9ln
created: 2027-01-02
updated: 2027-01-02
archived_at: 2027-01-02
---

## Intent
The owner sees, for every watched project together, how many CI minutes and dollars this month has used, what is left of
a monthly budget, where the month is heading, and which projects and workflows cost most; and is told once as the cost
passes each fifth of the budget.

## Context
The owner's cockpit issue SOFTURE/COCKPIT#437: a month of paid runners cost far more than the free credit covers.

## Constraints
- It only watches: nothing stops, cancels or blocks a workflow or a runner.
- The budget is 50 USD a month by default, counted from the 1st (UTC, as the runner provider bills), thresholds at 10, 20,
  30, 40 and 50 USD; each is signalled once a month. Past the budget it goes on counting.
- A job counts once, whatever reruns its run had; a rerun of the job itself is a new job.
- No release and no deploy; they wait for the owner's separate word.
- Generic: budget, allowance and provider access are runtime configuration.

## Notes
- Frame skipped: the owner named the outcome, the numbers and the sources.

## Decisions (auto)
- Where the signal shows → a notice on the inbox and the overview until a member confirms it, not an inbox entry: entries
  come from the projects' own state, and this one belongs to no project.
- The thresholds → fifths of `CI_BUDGET_USD`, so another budget needs one setting.
- MCP → part of `get_overview`, so an assistant sees it at every status without another call.
- The Ubicloud cost → its current invoice when an API key is set; else list price per started minute, 17% for the
  machine's life beyond the job, less the monthly free credit of 2.50 USD.
- GitHub's allowance → an amount, not minutes: GitHub includes 12 USD a month per account on its free plans
  (`CI_GITHUB_INCLUDED_USD` for another plan). Each repository owner has one allowance.
- Its own job beside the scan, on the scan's period → a long first read never delays the scan.

## Done
Projects, the inbox notice and `get_overview` show this month's CI minutes and cost of all watched projects against the
budget. The Ubicloud key waits for the owner in the open change `ubicloud-invoice-checked`; without it the cost is an estimate.
