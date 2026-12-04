# Implementation review: packages-group-and-project-tabs

Verdict: approve. Reviewed 018e660 against plan.md and change.md.

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | The roadmap's per-tab `title` (full `owner/name`) is not shown: `TabBarItem` has no `title`. | Accepted as a theme gap: SOFTURE/AI#1658. The chosen card's heading shows `owner/name`. No local `linkComponent` workaround. |
| 2 | Suggestion | "1 of 1 projects need an update" does not pluralise; the message layer has no plural rule. | Kept: the same shape as the other count messages; not worth a plural layer here. |
| 3 | Suggestion | The project strip's name reads "Projects in No group" for No group. | Kept: it names the shown group as the tab does. |

Checks: every roadmap test case is covered (unit: status cases, group rule, prefix strip, status in the tab's name,
fallbacks; e2e: marks, no card before choosing, behind card, address, reload, stale project, keyboard, 1280 and 390
layout, touch targets). No local tab strip, no hand-coloured icons: the theme's `TabBar` status only.
