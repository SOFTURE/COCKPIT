---
change_id: cloudflare-beacon-csp
title: "security: the enforced page policy admits the Cloudflare Web Analytics beacon (#335)"
status: archived
roadmap_item: null
branch: claude/project-thread-bsrmd3
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
The production edge adds the Cloudflare Web Analytics beacon (`https://static.cloudflareinsights.com/beacon.min.js`)
to every HTML page without the request's nonce. The enforced page policy (#312) runs it, and still blocks every other
script that carries no nonce. Closes #335 (release blocker).

## Context
- `createSiteCspProxy` (`src/security/content-security-policy.ts`) builds the policy with `createCspProxy` from
  `@softure-ai/security/csp`; its `script-src` defaults to `'self' 'nonce-…' 'strict-dynamic'`. Under
  `'strict-dynamic'` a browser ignores `'self'` and host sources, so no host entry can admit the beacon.
- `@softure-ai/security` 0.2.18 adds `strictDynamic: false`: the policy keeps `'self'` and the nonce and honours
  hosts added through `directives`. `package.json` pins `^0.2.16`.
- The beacon sends its measurements to `https://cloudflareinsights.com` (`connect-src`).
- The e2e runs without the edge, so the guard (`e2e/test.ts`, `e2e/csp-violations.ts`) cannot see the beacon today.

## Constraints
- No `form-action` (breaks the OAuth consent redirect). No `'unsafe-inline'` in `script-src`.
- `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'` stay.
- The e2e CSP guard stays on for every spec; e2e stays ultra stable (no sleeps, no retries).
- No release, tag, publish or deploy.

## Notes
- Research skipped: the issue, the package's 0.2.18 changelog and type docs, and the two files that build and test
  the policy are the whole investigation; recorded above.
- Frame skipped: the outcome is fixed by the issue.

## Decisions (auto)
- Raise the range to `^0.2.18`. The 0.2.17 `CspCompat` is not adopted here: the app already runs zod jitless
  (`app/zod-without-eval.tsx`); swapping it is a separate change.
- Prove the beacon end to end in the e2e: the page's HTML is rewritten in the test to carry an edge-style beacon tag
  without a nonce (the beacon URL answered by a stub), as the edge does; a script from another host injected the same
  way must be blocked and reported.

## Done
The enforced page policy admits the edge-injected Cloudflare Web Analytics beacon and still blocks every other
nonce-less script: `@softure-ai/security` 0.2.18, `strictDynamic: false`, two Cloudflare origins. Unit, e2e and CI
green. No owner step; rides the next release, whose post-deploy checks read the policy header through the edge and
load a page with no violation.
