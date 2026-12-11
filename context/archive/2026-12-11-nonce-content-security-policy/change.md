---
change_id: nonce-content-security-policy
title: "security: a nonce-based script-src for every page (#312)"
status: archived
roadmap_item: null
branch: claude/project-thread-50jz5s
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
Every page answers with an enforced Content-Security-Policy whose `script-src` runs only scripts carrying the
request's nonce, so an injected script cannot run. Closes #312 (a minor finding of review #306); the static
directives shipped in `static-content-security-policy`.

## Context
- `@softure-ai/security` 0.2.16 ships `@softure-ai/security/csp` (SOFTURE/AI#1726): `createCspProxy` draws a nonce
  per request, answers with the policy and forwards it to Next, which stamps its own inline scripts with it;
  `getCspNonce` gives it to an inline script of the app's own (`ThemeScript`).
- `proxy.ts` runs the session guard; `next.config.ts` sends the static policy on every path.
- The bump to 0.2.16 comes with change `css-what` (#310) in its own thread; this change builds on it.

## Constraints
- No `form-action`: Chrome applies it to the OAuth consent form's redirect to the client on another origin.
- Keep `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`.
- The e2e stays ultra stable: no sleeps, no retries. No release, tag, publish or deploy.

## Notes
- Frame skipped: the issue and the package helper fix the shape; nothing to reframe.

## Decisions (auto)
- Enforced from the start, not report-only: the e2e fails on any violation of any page every spec opens
  (`e2e/test.ts`), so a blocked script cannot reach master unseen. No report endpoint (a new public route for no
  reader); can follow if production ever needs it.
- The static policy of `next.config.ts` stays: it covers what the proxy skips (`/api/`, static files, redirects),
  and on pages it is a subset of the nonce policy, so both together enforce the nonce policy.
- Zod's JIT probe (`Function("")` in a try) is a blocked eval the browser reports on every screen with a form; the
  browser side runs zod jitless (`app/zod-without-eval.tsx`). Filed upstream as SOFTURE/AI#1751 so the helper documents it.

## Summary
Every page answers with an enforced `Content-Security-Policy` from `@softure-ai/security/csp` (`proxy.ts`, applied after
the session guard): `script-src 'self' 'nonce-<per request>' 'strict-dynamic'`, no `form-action`. The root layout passes
the nonce to the theme script; the browser runs zod jitless. Every e2e spec fails on a CSP violation of its page.

## Done
Closes #312. No owner step; rides the next release.
