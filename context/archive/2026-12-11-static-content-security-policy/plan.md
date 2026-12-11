# Plan: static-content-security-policy

## Approach
A small `src/security/site-headers.ts` extends the consent page's headers with the static CSP directives;
`next.config.ts` sends it on every path.

## Decisions (auto)
- See change.md `## Decisions (auto)`.

## Phase 1: Static CSP site-wide (TDD)
- Files: `src/security/site-headers.ts`, `next.config.ts`, `tests/security/site-headers.test.ts`,
  `tests/security/frame-headers.test.ts`.
- Done when: the header tests fail before and pass after; every consent-page directive is kept, no `form-action`;
  typecheck, lint, unit tests and the pull request's CI (gates, e2e, deploy-dry-run, cli-package, context-doctor),
  whose e2e runs every page under the new header, are green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Static CSP site-wide

#### Automated
- [x] 1.1 The header tests fail before the change and pass after it (2 failed, 14 pass) — 49879e5
- [x] 1.2 typecheck, lint and unit tests pass: 1726 passed (217 files) — 49879e5
