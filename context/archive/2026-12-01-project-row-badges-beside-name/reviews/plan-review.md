# Plan review: project-row-badges-beside-name

Reviewed: plan.md @ 2026-12-01. Verdict: ready. Findings: 0 critical, 0 warning, 1 suggestion.

## Findings
- Suggestion: the e2e helper `expectFoldListRow` checks the status sits on the name's line; with the badges on that
  line too, it must also check the badges do not push the status off it at 1280 px. Accepted: the helper checks the
  first badge's top against the name's top and the status's top against the summary's top.

## Decisions (auto)
- No tone for counts and times: they are facts, not states.
