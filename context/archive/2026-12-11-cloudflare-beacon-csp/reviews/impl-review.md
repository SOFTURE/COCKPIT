# Implementation review: cloudflare-beacon-csp

Verdict: approved, no findings.

- Diff matches the plan: `@softure-ai/security` `^0.2.16` -> `^0.2.18` (lockfile: that entry only);
  `createSiteCspProxy` passes `strictDynamic: false` and adds exactly two origins; signature unchanged.
- Built policy (read from `proxy(/login)`): `script-src 'self' 'nonce-…' https://static.cloudflareinsights.com`,
  `connect-src 'self' https://cloudflareinsights.com`; `object-src 'none'`, `base-uri 'self'`,
  `frame-ancestors 'none'` kept; no `form-action`, no `'unsafe-inline'` in `script-src`.
- Tests: the unit tests pin the hosts and that no other host is admitted; the e2e proves the real browser behaviour
  both ways and was shown red on the old policy. The global e2e guard is untouched.
- `'self'` scripts now count (ignored before under `'strict-dynamic'`); the origin serves only the app's bundle.
- Production check after the deploy (policy header through the edge, a page without violations) is a run check of
  the release, not an owner step.
- No release, tag, publish or deploy.
