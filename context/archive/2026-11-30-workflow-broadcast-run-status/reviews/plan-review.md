# Plan review: workflow-broadcast-run-status

Verdict: approve (auto).

## Findings
1. Warning, `updated_at` doubles as the takeover guard; writing run updates into it would also move the "dispatched
   at" time. Accepted: a separate `dispatched_at`, and run writes leave `updated_at` alone.
2. Warning, a scan interval longer than 30 minutes would never search a missing run before the deadline if "missing"
   were decided by time alone. Accepted: `missing` is set only by a search that ran after the 30 minutes and found
   nothing.
3. Warning, extra reads per scan. Accepted: one read per open dispatch at most 7 days old; completed and missing
   sends are never read again; the scan's budget check and `rate_limited` pause apply.
4. Suggestion, the run badge look is private to the project history. Accepted: one shared `RunResultBadge`, used by
   both (the CT-25..CT-35 rule).
5. Suggestion, WD-2 runs in parallel and touches `broadcast-form.tsx` and `actions.ts`, which this plan leaves alone;
   both edit `messages/*.ts` in their own blocks. Accepted.

## Decisions (auto)
- No new write toward watched repositories; only GET reads. No release, tag, publish or deploy.
- User-visible text through `messages/en.ts` and `messages/pl.ts`; theme components and tokens only; fictional fixtures.
