# Research: e2e-delete-waits-for-confirmation

## How it works today
- Settings' group row menu (`src/projects/project-group-forms.tsx`) uses theme-notion `RowActionsMenu` with a
  confirmed destructive action; `confirmDestructive` keeps the alert dialog open, buttons disabled and "Deleting…" on
  the confirm button until `deleteProjectGroupAction` resolves, then closes it. The action deletes the row
  (`modules/projects/groups.ts`, FK sets the projects' group to null) and revalidates the layout.
- `/projects` reads groups and projects per request (`loadProjectGroups`, `loadOverview`): no cache can show a deleted
  group.
- `src/shell/confirm-delete-button.tsx` (broadcast delete) behaves the same: closes only after the action.
- Radix's modal alert dialog hides everything outside it from the accessibility tree (`aria-hidden`), so role locators
  outside it resolve to nothing while it is open.

## The failure
The spec asserted `expect(row).toHaveCount(0)` right after pressing Delete. With the dialog open the row is hidden,
so the assertion passed while the action was pending; `page.goto("/projects")` then aborted it. Under 4 workers the
request had not reached the server, so the group stayed.

## Reproduction
Routing the Settings server-action POST through a 3 s hold: the old test fails exactly as in CI (Fir desk section count
1); probes right after `expect(row).toHaveCount(0)` find the dialog visible with "Deleting…".

## Same pattern elsewhere
- `project-groups.spec.ts` phone test: Delete, then `groupRow(...).toHaveCount(0)` (passes while pending; the test ends
  after it, so the delete can be lost silently).
- `project-settings.spec.ts` "a group deleted elsewhere": Delete in a second tab, row count 0, then `other.close()`,
  which can abort the delete; the pick that follows then saves instead of being refused.
- `broadcast.spec.ts` delete: the history row count 0 passes while the dialog is open.
- Already waiting inline: `project-groups.spec.ts` desktop delete, `scheduled.spec.ts` delete.
- Positive assertions after a confirm (promote, plan-send, error-tab "Send" then a link) cannot pass early: the link is
  hidden until the dialog closes.
