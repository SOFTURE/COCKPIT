# Implementation review: empty-roadmap-is-no-read-error

- Drift from the plan: none.
- A file without the table, with an unreadable row or with only its header line keeps the warning, each tested.
- The progress shown stays the state's own `done` and `total`, the same as on the project page.
- `get_roadmap` and the CLI read the same view, so they no longer answer a fallback for such a file.

Verdict: approved.
