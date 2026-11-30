# Plan: broken-project-repair-issue

## Approach
1. `src/project-page/repair-marker.ts`: `<!-- cockpit-repair: {"reasons": [...]} -->` (parse with zod over
   `BROKEN_REASONS`, format). Any open issue with it is the project's open repair.
2. `formatRepairIssue` in `src/forge/issues.ts`: title `COCKPIT command: repair the project (<reason words>)`; body
   names the requester, lists each reason with its evidence (run link and time, pull request, doctor job link and
   failure codes, read status and times, alert names as plain text), asks for a green main branch, a passing doctor
   and a readable `context/state.json`, and ends with the cockpit-command line and the marker.
3. Shared, not copied: `src/forge/issue-write.ts` holds the per-key serialisation and the forge-failure mapping that
   `promoteRoadmap` uses today; promote and repair both call it.
4. `src/project-page/repair-issue.ts`: `findOpenRepair(issues)`, `fileRepairIssue` (serialised per project; open
   repair → returned as already asked; label check; create; adopt on a lost answer) and `repairAndWake` (wakes only a
   new issue). Codes `repair.forge_not_configured | repair.not_broken | repair.label_missing | repair.forge_*`.
5. One confirm-and-result component: `PromoteForm`'s body moves to `src/shell/confirm-issue-form.tsx`
   (`ConfirmIssueForm`, state type `IssueFormState` in `src/shell/issue-form-state.ts`); `PromoteForm` and the new
   `RepairForm` (`src/project-page/repair-form.tsx`) are thin wrappers. `SectionCard` gets `actionPlacement: "stack"`
   (under the title and full width on a phone).
6. `askRepairAction` in `app/(app)/projects/[owner]/[name]/actions.ts`: signed-in member; the reasons are computed
   again on the server from the overview row and the page's failure (never from the form); `repairAndWake`; messages
   from `projectPage.errorTab.repair` (forge errors reuse the promote's texts).
7. The page lists the open repair (`loadOpenRepair`, server-only) only while the Error tab is shown and passes the
   form as the card's action: the link to the open issue instead of the button while it is open.

## Key decisions
- Marker name `cockpit-repair:` instead of the item's `cockpit: {"repair": ...}`: the bare `cockpit:` form is an
  owner-queue answer to COCKPIT's answer reader and to the project's skill.
- Times in the issue in UTC ISO form (the issue is read by the project's sessions, not by the owner's clock).
- Primary (default) button variant: the card's one primary action.

## Phase 1: Repair issue
- Files: `src/project-page/{repair-marker,repair-issue,repair-form,load-open-repair,error-tab}.ts(x)`,
  `src/forge/{issues,issue-write}.ts`, `src/roadmap/{promote-roadmap,promote-form,promote-form-state}.ts(x)`,
  `src/shell/{confirm-issue-form,issue-form-state,section-card}.ts(x)`, the project page and its actions,
  `messages/{en,pl}.ts`, `tests/**`, `e2e/project-error-tab.spec.ts`, `e2e/add-routine.ts`.
- Mode: TDD for the marker, the format and find-or-create; view tests after the component.
- Done when: `formatRepairIssue` exact title, body and marker for one and four reasons; an injected instruction in an
  alert name stays plain text; find-or-create returns the open issue on a second call and creates a new one after
  the first is closed; `repairAndWake` creates before waking and does not wake an existing one; label missing and
  no forge refused; the promote tests still pass unchanged; view test: the button while none is open, the link while
  one is; e2e with the fake forge: press, confirm, the tab shows the issue link, the Routines tab shows the fire, at
  1280 and 390 px (full-width button on the phone); screenshots light and dark at both widths inspected; gates
  green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Repair issue

#### Automated
- [x] 1.1 Marker and `formatRepairIssue`: exact title, body, marker; outside text stays plain — 246084b
- [x] 1.2 Find-or-create and wake: second press finds the first, a closed one allows a new one, wake only when new — 246084b
- [x] 1.3 One confirm form for promote and repair; the tab shows the button or the open issue's link — 246084b
- [x] 1.4 E2e: press, confirm, issue link, Routines tab fire, 1280 and 390 px — 246084b
- [x] 1.5 Gates green: typecheck, lint, unit, e2e: unit 1103/1103 (154 files) + new tests, e2e 136/136 locally — 246084b

#### Manual
- [x] 1.6 Screenshots at 1280 and 390 px, light and dark, of the tab with the button and with the link inspected (evidence store): project files `cockpit/evidence/broken-project-repair-issue/{02-repair-button,03-repair-asked}-after-{1280,390}-{light,dark}.webp` — 246084b
