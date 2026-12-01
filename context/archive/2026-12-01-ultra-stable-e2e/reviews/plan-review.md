# Plan review: ultra-stable-e2e

Reviewed: plan.md @ 2026-12-01. Mode: light (test code and the Playwright config only). Verdict: ready.
Findings: 0 critical, 1 warning, 1 suggestion.
Grounding: 9/9 paths, 2/2 commands (gates, `npm run e2e`)

## Lenses
| Lens | Result |
| --- | --- |
| Coverage and end state | PASS (every open failure since 2026-11-30 mapped to a step; fixed ones checked on master) |
| Verifiability | PASS (grep for one-shot reads, repeated fresh-database runs, CI's two passes) |
| Data and migrations | PASS (none) |
| Tests | PASS (no retries, no skip; checks keep their values, only their timing becomes web-first) |
| Security | PASS (no product code) |
| Scope | PASS (grouped-projects left to PR #228) |

## Findings
- Warning: `submitRepository` pressing again could send a second action if the first one is sent after 5 s.
  Accepted: the browser sends a form's action on the click itself; 5 s is the bound for a press that sent nothing,
  and once a request is seen the helper never presses again.
- Suggestion: a polled check that can never pass waits up to the test timeout before failing. Accepted: `toPass`
  reports the last assertion's message, which names the box and the value.

## Decisions (auto)
- Plan accepted.
