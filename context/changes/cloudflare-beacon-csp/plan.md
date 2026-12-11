# Plan: cloudflare-beacon-csp

## Approach
Bump `@softure-ai/security` to 0.2.18 and build the page policy with `strictDynamic: false`, adding
`https://static.cloudflareinsights.com` to `script-src` and `https://cloudflareinsights.com` to `connect-src`. Unit
tests pin the built policy; one e2e spec rewrites a page's HTML the way the edge does and checks the beacon runs with
no violation while a script from another host is blocked.

## Phase 1: Policy admits the beacon

- Files: `package.json`, `package-lock.json`, `src/security/content-security-policy.ts`,
  `tests/security/content-security-policy.test.ts`, `e2e/csp.spec.ts`.
- Mode: TDD (the unit test on the built policy first, then the proxy option).
- Contract: `createSiteCspProxy({ development })` keeps its signature; the page policy's `script-src` is
  `'self' 'nonce-…' https://static.cloudflareinsights.com` (plus `'unsafe-eval'` only in development); `connect-src`
  adds `https://cloudflareinsights.com`.
- Done when: unit tests assert both hosts, no `'strict-dynamic'`, the nonce kept, no `'unsafe-inline'`, no
  `form-action`; the e2e spec shows the edge-injected beacon runs with zero violations and a nonce-less script from
  another host is blocked and reported; gates, build, e2e and the doctor are green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Policy admits the beacon

#### Automated
- [ ] 1.1 Lockfile resolves `@softure-ai/security` 0.2.18; `npm audit` 0
- [ ] 1.2 Unit: built policy has both Cloudflare hosts, no `'strict-dynamic'`, nonce kept, no `'unsafe-inline'`, no `form-action`
- [ ] 1.3 E2E: edge-style beacon runs with no violation; a script from another host is blocked and reported
- [ ] 1.4 Gates green (typecheck, lint, test), `npm run build`, full e2e, `npx softure-skills doctor`
- [ ] 1.5 Pull request CI green (gates, e2e, deploy-dry-run, cli-package, context-doctor)
