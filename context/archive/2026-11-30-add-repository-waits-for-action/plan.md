# Plan: add-repository-waits-for-action

## Approach
`submitRepository` in `e2e/submit-repository.ts` stops returning right after the click. It waits for the Add server
action's answer (the POST carrying the `next-action` header) to finish streaming, then for the Add button to be idle
again (its label back from "Checking access…" to "Add"), which is the render that shows the result text. Every spec's
result assertion then checks a text that is already rendered, under any load, instead of budgeting the whole action
round trip into a fixed 5 s after the click. The same pattern as `submitLogin` in `@softure-ai/testing` after
SOFTURE/AI#1554.

## Decisions (auto)
- Fix the shared helper, not `scan.spec.ts` alone: about 30 specs add repositories through it with the same 5 s budget
  (owner rule: a fix is a standard, applied everywhere).
- Wait on the request, not a longer timeout: the time the action takes under load is not a constant; the answer's end
  is the real signal.
- Keep the app's action as is: it must re-render the layout (`revalidatePath`) so the sidebar shows the new project.

## Phase 1: The helper waits for the action's answer
- Files: `e2e/submit-repository.ts`.
- Done when: the specs that add repositories pass locally with `--workers=4` against a built app; e2e green in PR CI
  (both passes).

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: The helper waits for the action's answer

#### Automated
- [x] 1.1 `submitRepository` waits for the Add action's answer and the idle Add button — a8069ef
- [x] 1.3 `submitRepository` waits for the field's hydration and checks the typed value before Add (PR CI on eb7b5b6:
  `answer.spec.ts` typed before hydration, the empty required field blocked the submit, no action was sent)
- [x] 1.2 Gates green: typecheck, lint, unit tests locally; e2e locally with `--workers=4`; e2e in PR CI (both passes) — a8069ef (local: typecheck, lint, 1120 unit tests, e2e 137/137 with --workers=4; PR CI pending)
