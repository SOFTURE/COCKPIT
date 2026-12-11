# Implementation review: nonce-content-security-policy

Verdict: approved (auto). The diff matches the plan's one phase; no drift.

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | The e2e guard first listened to console lines, which Playwright does not surface for CSP; it passed vacuously. | Fixed before commit: it listens to `securitypolicyviolation`, and `e2e/csp.spec.ts` proves it sees a blocked inline handler. |
| 2 | Warning | Zod's JIT probe is a blocked eval on every screen with a form. | Fixed: the browser runs zod jitless (`app/zod-without-eval.tsx`); upstream SOFTURE/AI#1751. |
| 3 | Suggestion | `/account/mcp` has no level-1 heading; the spec waits for `main` to hydrate instead. | Accepted as is (out of scope). |

Security: no `form-action`; `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'` kept; `script-src` has no
`'unsafe-inline'` and no `'unsafe-eval'` outside `next dev`; a new nonce per request (unit test).
