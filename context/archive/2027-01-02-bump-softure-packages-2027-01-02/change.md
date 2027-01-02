---
change_id: bump-softure-packages-2027-01-02
title: "The app runs on the newest SOFTURE packages"
status: archived
roadmap_item: null
branch: claude/project-thread-2rohl6
created: 2027-01-02
updated: 2027-01-02
archived_at: 2027-01-02
---

## Intent
Every `@softure-ai/*` package is on its newest version.

## Context
Three SOFTURE packages move; the changelogs say "Migrate: nothing" for what the app uses:

- core 0.2.14 → 0.2.15: the calendar and local date-time zod schemas live in modules of their own (same names, same
  entry), so a client bundle of the calendar helpers no longer carries zod.
- theme-kit 0.1.11 → 0.1.12: optional `componentClasses` on a theme; `extendTheme` keeps the base's list.
- theme-notion 0.69.0 → 0.70.0: `Badge`, `Status`, `Button` and `SortableItem` render a few short component classes
  instead of their whole utility lists. The utilities ship in `theme.css`, which `app/globals.css` imports; a
  `className` passed by the app still wins.

theme-notion 0.70.0 changes one look its notes do not name: `[&>svg]:size-3` of a badge now sits in a `:where()` rule, so
a size utility on the icon itself wins over it. Two badges of the app (the Board's "Blocked", the Deploys page's secret
check) carried a `size-3.5` that never applied; their icon grew from 12 to 14 px.

`npx softure-skills doctor --audit`: no high or critical advisory. The third-party actions are on their newest releases.

## Constraints
- No release, tag, publish or deploy: the bump rides the next release the owner orders.

## Notes
- Research skipped: the changelogs and a file diff of the published packages are the whole investigation.
- Frame skipped: the outcome is fixed by the package-update routine.

## Decisions (auto)
- Held majors, as before: TypeScript 7 and @types/node 26 (the runtime is Node 22); neither is a security bump.
- The two icons drop their own size, so the badge sets it as before and every chip's icon stays 12 px. The package is not
  held: the app had a utility that never applied, and removing it works around nothing.

## Done
Packages at the versions above; the look of every captured screen is unchanged. Filed SOFTURE/AI#2183. No owner step.
