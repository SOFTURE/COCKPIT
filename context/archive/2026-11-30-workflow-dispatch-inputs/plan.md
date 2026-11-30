# Plan: workflow-dispatch-inputs

## Approach
1. `yaml` as a direct dependency. `src/forge/workflow-definition.ts` (new, pure): `parseWorkflowDefinition(text)` →
   `dispatchable` with typed inputs, `not_dispatchable`, or `invalid`.
2. `src/forge/workflows.ts`: `readWorkflowDefinition(client, owner, name, path)` reads the file on the default branch
   through the contents API and parses it; a read failure is returned as such.
3. Listing: each listed workflow carries its `definition` (`null` when the file could not be read).
   `getWorkflowChoices` offers only dispatchable workflows and lists `notRunnable` (path and projects) for files that
   could not be read or parsed; files without the trigger are left out.
4. `src/broadcast/workflow-inputs.ts` replaces the `key=value` parser: `getInputFields(projects, picked, path)` (the
   union with `declaredIn`/`missingIn`), `readSubmittedInputs(formData)` and `validateWorkflowInputs(fields, values)`
   (unknown key, required, choice option, boolean, number).
5. Server action: re-reads the chosen workflow's definitions for the picked projects, builds the same fields,
   validates, then sends. `dispatchHeldSend` filters the inputs to the keys the project declares (definition read
   right before the dispatch; unreadable → inputs as stored).
6. Form: one `Field` per input (theme `Input`, `Checkbox`, `Select`), required mark, default pre-filled, description as
   `FieldDescription`, a quiet note for inputs some picked projects do not declare; the send button stays disabled
   while a required input is empty. The textarea goes. Messages in `en` and `pl`.

## Key decisions
- Definitions are read with the workflow list on the switch to "Run workflow" and kept for the page's life; the server
  re-reads only the chosen workflow in the chosen projects (research: unknown resolved).
- Union across projects takes the first project's definition per key; an input is required if any project requires it.
- A boolean input is sent as `true`/`false`; an empty optional text input is left out of the dispatch.
- The per-project filter reads the definition again at dispatch time, so a Retry follows the file as it is then.

## Phase 1: Typed inputs
- Files: `package.json`, `package-lock.json`, `src/forge/{workflow-definition,workflows}.ts`,
  `src/broadcast/{workflow-inputs,workflow-choices,load-workflow-listing,dispatch-workflow,broadcast-form}.ts(x)`,
  `app/(app)/broadcast/actions.ts`, `messages/{en,pl}.ts`, `tests/**`, `e2e/{fake-forge,broadcast-workflow.spec}.ts`.
- Mode: TDD for the parser, the union and validation; view tests after the form.
- Done when: parser fixtures (scalar, list, map with each input type, no dispatch, invalid YAML, unknown type), the
  union across two projects, validation (required, choice, boolean, number, unknown), the per-project filter, an
  instruction in a description stays text; e2e: only the dispatchable workflow is offered, a choice renders its
  options, a missing required input blocks the send, the dispatch carries typed values; at 1280 and 390 px; screenshots
  light and dark inspected and stored; gates green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Typed inputs

#### Automated
- [x] 1.1 Workflow definition parser and read (`yaml`), dispatchable-only choices with not-runnable files — 40e27dd
- [x] 1.2 Input fields union, submitted-value validation, per-project filter at dispatch — 40e27dd
- [x] 1.3 Form: one typed field per input, server action validates before any dispatch — 40e27dd
- [x] 1.4 E2e: only dispatchable offered, choice options, required blocks send, typed dispatch, 1280 and 390 px — 40e27dd
- [x] 1.5 Gates green: typecheck, lint, unit, e2e — 40e27dd (verified by agent: typecheck, lint, 1181 unit, full e2e 140 passed)

#### Manual
- [x] 1.6 Screenshots at 1280 and 390 px, light and dark, of the typed form inspected (evidence store) — 40e27dd (verified by agent: cockpit/evidence/workflow-dispatch-inputs/01-compose, 02-detail, 03-list at 1280/390 light/dark)
