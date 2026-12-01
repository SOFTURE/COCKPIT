# Plan review: readable-inbox

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | The dialog's content lives in a portal: rows behind a modal dialog are hidden from the accessibility tree, so e2e checks on the row must close it first. | `e2e/open-entry.ts` opens and closes the dialog; specs read the answer in the dialog, then the row. |
| 2 | Warning | The dialog zooms in; a size measured during the animation is too small (42.7 px seen for 44 px buttons). | `openEntry` waits for the dialog's animations to finish. |
| 3 | Suggestion | Deriving a title in COCKPIT duplicates what the projects should write. | Kept as a fallback until SOFTURE/SKILLS#118; then the row reads the project's title. |

## Decisions (auto)
- All findings applied. Verdict: ready to implement.
