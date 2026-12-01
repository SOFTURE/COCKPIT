# Implementation review: entry-dialog-header-footer

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | The theme's close button is absolutely placed in the scrolling content and scrolled away with the body. | `DetailsDialog` hides it and puts its own 44 px close button in the sticky header; e2e checks it stays in view at 390 px. |
| 2 | Suggestion | The dialog title no longer repeats the item ID (it sits in the header's facts line); the answer spec looked for `TH-2 · …`. | Spec updated to the title plus the ID in the header. |
| 3 | Suggestion | The sticky header classes duplicate the theme's footer pattern locally. | One place only (`src/shell/details-dialog.tsx`), tracked by SOFTURE/AI#1576. |

Drift from the plan: none. Progress matches the commits. No migration, no new dependency.

## Decisions (auto)
- All findings applied or tracked. Verdict: ready to archive.
