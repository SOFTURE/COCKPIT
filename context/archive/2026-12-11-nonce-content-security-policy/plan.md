# Plan: nonce-content-security-policy

## Approach
`proxy.ts` applies `createCspProxy({ mode: "enforce" })` (wrapped in `src/security/content-security-policy.ts`) last,
after the session guard. The root layout reads the nonce and passes it to `ThemeScript`. The e2e base test fails
any test whose page reported a CSP violation; a dedicated spec checks the header, the nonce on every inline script
and that the guard sees a blocked inline handler.

## Decisions (auto)
- See change.md `## Decisions (auto)`.

## Phase 1: Enforced nonce policy and its tests (test-after)
- Files: `src/security/content-security-policy.ts`, `proxy.ts`, `app/layout.tsx`, `app/zod-without-eval.tsx`,
  `src/security/site-headers.ts` (comment), `tests/security/content-security-policy.test.ts`, `e2e/test.ts`,
  `e2e/csp-violations.ts`, `e2e/csp.spec.ts`, `package.json`/`package-lock.json` only through the 0.2.16 bump of #310.
- Contract: a page response carries `Content-Security-Policy` with `script-src 'self' 'nonce-<new per request>'
  'strict-dynamic'`, no `'unsafe-inline'` for scripts, no `form-action`; the request forwards the policy and
  `x-nonce`; redirects and `/api/` keep only the static policy.
- Done when: unit tests cover the contract above; `e2e/csp.spec.ts` passes; the whole e2e suite passes with the
  guard on every spec; typecheck, lint, unit tests and the pull request's CI (gates, e2e, deploy-dry-run,
  cli-package, context-doctor) are green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Enforced nonce policy and its tests

#### Automated
- [x] 1.1 Unit tests of the proxy's policy pass: 7 in tests/security/content-security-policy.test.ts
- [x] 1.2 `e2e/csp.spec.ts` passes, and the guard fails a page with a blocked inline handler: 3 passed
- [x] 1.3 The whole e2e suite passes with the guard on every spec: 219 passed (7.5m), no retries
- [x] 1.4 typecheck, lint and unit tests pass: 1782 passed (225 files)
