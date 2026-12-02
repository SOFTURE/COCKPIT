# Plan: failed-answer-renders-the-page

## Approach
1. `app/(app)/inbox/answer/actions.ts`: a failed answer calls `revalidatePath("/", "layout")` as a sent one does. Its
   response then carries the page rendered after the claim was released, applied after any earlier refresh, so the
   entry is open again and the form keeps its failure.
2. `e2e/fake-forge.ts`: `POST|GET|DELETE /__label-hold/<owner>/<name>` holds a repository's label reads (at most 20 s).
3. `e2e/answer.spec.ts`: a test holds the page's refresh in the browser and the label read in the fake forge, sends the
   answer, lets the refresh render while the answer is claimed, then releases the read: the failure shows under the
   form, Send answer is enabled, and no Sending badge is left.

## Key decisions
- Revalidating on failure instead of keeping the result outside the form: tried both; the render alone puts the entry
  back with the form and its failure, so the smaller fix stays.
- The project page uses the same action, so it is fixed too.

## Phase 1: Fix and reproduce
- Files: the three above (no CHANGELOG entry: CHANGELOG is written at release).
- Mode: TDD (the e2e fails without the fix: status element not found, the dialog stuck on Sending).
- Done when: gates green; the answer spec green; full e2e green with 4 workers. PR CI (all jobs) is the merge gate;
  master CI on the merge commit is read after the merge.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Fix and reproduce

#### Automated
- [x] 1.1 The new e2e fails without the fix (status not found, dialog on Sending) — 2929e34
- [x] 1.2 Gates green: typecheck, lint, unit tests 1531/1531 — 2929e34
- [x] 1.3 Answer spec green with the fix (6/6) — 2929e34
- [x] 1.4 Full e2e green with 4 workers (186 passed, 1 skipped) — 2929e34
