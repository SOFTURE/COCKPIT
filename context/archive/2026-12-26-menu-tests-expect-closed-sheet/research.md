# Research: menu-tests-expect-closed-sheet

- **Failure:** `scheduled.spec.ts` pressed "Scheduled tasks" in the phone menu and then read `aria-current` on that link, "the
  sheet stays open". Since PR #402 the sheet closes.
- **Why the pull request was green:** the sheet's links stay on the page while it slides out. The check passed when the new
  page arrived within the slide, and failed when it arrived later, as on master.
- **The same assumption elsewhere:** `grouped-sidebar.spec.ts` (the project link at 390 px). The other specs press menu links
  only at the desktop width.
- `openSheetOnPhone` was copied in both specs.
