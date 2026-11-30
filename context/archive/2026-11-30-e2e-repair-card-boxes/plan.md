# Plan: e2e-repair-card-boxes

## Approach
A shared e2e helper `readBoxesTogether` returns the boxes of several locators from one `getBoundingClientRect`
pass. The wide-screen repair check polls it; the phone check reads its three boxes with it.

## Phase 1: One-frame boxes
- Files: `e2e/read-boxes-together.ts` (new), `e2e/project-error-tab.spec.ts`, `e2e/scheduled.spec.ts`.
- Done when: the spec passes locally against a built app; e2e green in PR CI (both runs).

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: One-frame boxes

#### Automated
- [x] 1.1 `readBoxesTogether` and both repair layout checks use it — 1738848
- [x] 1.3 The weekly task check keeps the planned time without its relative part — d95cf63
- [x] 1.2 Gates green: typecheck, lint, both specs locally (4 and 10 passed); e2e in PR CI (both runs) — d95cf63
