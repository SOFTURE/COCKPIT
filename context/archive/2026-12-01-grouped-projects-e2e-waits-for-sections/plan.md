# Plan: grouped-projects-e2e-waits-for-sections

## Approach
`sectionLabels(scope)` becomes a web-first read: `expect.poll` on the raw labels until they contain `Group: Elm desk`,
`Group: Fir desk` and `Group: No group`, then it returns the labels. The order assertions stay unchanged.

## Phase 1: Wait for the sections
- Files: `e2e/grouped-projects.spec.ts`.
- Done when: the spec passes locally against a built app several times in a row; e2e green in PR CI.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Wait for the sections

#### Automated
- [x] 1.1 `sectionLabels` waits for the spec's groups and No group before returning the labels — 5b5f5c8
- [x] 1.2 Gates green: typecheck, lint; the spec locally against a built app, 3 runs, 3 passed each — 5b5f5c8
