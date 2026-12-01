# Plan review: project-rows-fold-open

Reviewed: plan.md @ 2026-12-01. Mode: light (presentation only). Verdict: ready.
Findings: 0 critical, 1 warning, 1 suggestion.

## Lenses
| Lens | Result |
| --- | --- |
| Coverage and end state | PASS (badges, table, links, layout spec from change.md) |
| Verifiability | PASS (unit for words and tones, e2e for folding, links and layout, screenshots) |
| Data and migrations | PASS (none) |
| Tests | PASS |
| Security | PASS (no server change; links are the app's own and the forge's run URLs as before) |
| Scope | PASS (Projects list only; no inbox file) |

## Findings
- Warning: links in the closed row's table are hidden, so e2e that clicked the run and pull request links on the row
  must open the row first. Accepted: the plan's e2e step covers `ci-from-pull-request.spec.ts`.
- Suggestion: keep the badges' data attributes so the specs and the digest-free hooks stay stable. Accepted (Key
  decisions).

## Decisions (auto)
- Plan accepted.
