# Implementation review: broken-project-repair-issue

Verdict: approve (auto).

## Checked
- Drift from plan: none. `formatRepairIssue` (`src/forge/issues.ts`) with the `cockpit-repair:` marker
  (`src/project-page/repair-marker.ts`); `fileRepairIssue` / `repairAndWake` (`src/project-page/repair-issue.ts`)
  serialise per project, find the open repair, check the label, create, adopt a lost answer, and wake only a new
  issue; promote and repair share `serializeIssueWrite` and `toIssueWriteFailure` (`src/forge/issue-write.ts`), so
  neither keeps a copy.
- One control: `ConfirmIssueForm` (`src/shell/confirm-issue-form.tsx`) is the body `PromoteForm` had; `PromoteForm`
  and `RepairForm` are thin wrappers. The promote e2e and unit tests pass unchanged.
- Layout rule: the button is the Error card's one primary action (default variant), top right at 1280 px, under the
  title at full width on 390 px (`SectionCard` `actionPlacement: "stack"`); the link replaces it while the issue is
  open. Theme components and tokens only.
- Safety: the action computes the reasons on the server from the overview row and the page's read failure, never
  from the form; outside text (alert titles, doctor codes) goes into the body as code spans without `<`, `>` or
  backticks, so no `<!--` marker can be smuggled in; a non-http(s) link is left out. One write only (NFR-7).
- Copy: `projectPage.errorTab.repair` in `messages/en.ts` and `messages/pl.ts`; forge errors reuse the promote's texts.

## Findings
1. Warning (fixed), at 390 px the card's description shared the title's row once the action moved under the title
   (the header grid put it in the action's empty column), so the two overlapped. `SectionCard` now spans the title
   and its line over both columns whenever the action sits under them; a view test and the phone e2e (title above
   line, control under both) guard it. The roadmap overview's `wrap` card has no line and was not affected.
2. Suggestion, the open repair is read from the forge each time the Error tab is shown (the scan stores no cockpit
   issues). Kept: one call, only on that tab, as the roadmap page reads its promotions.
