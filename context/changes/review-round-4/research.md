# Research: review-round-4

| # | Important finding | Where |
| --- | --- | --- |
| 1 | One put-off entry in any project makes `cockpit inbox` refuse the whole answer | `cli/answer-schemas.ts`, `cli/render-views.ts` |
| 2 | The Board keeps showing old card data after Refresh while no card moved | `src/plan/plan-board.tsx` |
| 3 | The context drift flags never show on a real project: they looked for rows the state never lists | `src/drift/find-context-drift.ts` |
| 4 | A workflow file of a few kilobytes, nested deeply enough, can end the server process | `src/forge/workflow-definition.ts` |

Minor, fixed here: a reworded step whose Later was answered twice read as put off; a refused second answer lost the
first; answers, broadcasts and tasks counted a form's line break twice, and an entry with a line break could not be
answered; the CLI's message when a connection breaks mid-answer; texts about answering again; tests of the role five
actions act with, of three routes' session checks, and of actions written another way; the guards of taking a fire
over; the parser time test, which now measures CPU time, not the clock.
