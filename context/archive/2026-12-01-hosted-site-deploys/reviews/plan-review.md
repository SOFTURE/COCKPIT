# Plan review: hosted-site-deploys

Verdict: approve (auto).

## Findings
1. Warning, a token without `Deployments: read` would make every project without a deploy workflow `unknown`.
   Accepted: `refused` is `absent` (decision recorded in the plan).
2. Warning, extra reads per scan. Accepted: one list read per project without a deploy workflow, status reads capped
   at 5 and stopped at the first success.
3. Suggestion, a stored deploy read from before the change has no `platform`; the schema keeps it optional so stored
   reads stay valid.
4. Suggestion, the platform's own environment name varies (`Production`, `Production – <project>`). Accepted:
   production is `production_environment === true` or an environment name starting with "production" (any case).

## Decisions (auto)
- Change belongs to COCKPIT only; no SOFTURE issue (nothing in the skills declares deploy targets, nothing needs to).
- No new write toward watched repositories; no release, tag, publish or deploy.
