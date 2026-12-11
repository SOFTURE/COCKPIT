---
change_id: static-content-security-policy
title: "security: the static part of a site-wide Content-Security-Policy (#312)"
status: archived
roadmap_item: null
branch: claude/project-thread-ix0p1j
created: 2026-12-11
updated: 2026-12-11
archived_at: 2026-12-11
---

## Intent
Every path sends a Content-Security-Policy with the directives that need no per-request nonce, so plugins and a
`<base>` element pointing elsewhere are refused. Part of #312 (a minor finding of review #306); `script-src` follows
with the package helper (SOFTURE/AI#1726), so #312 stays open for it.

## Context
- `next.config.ts` sends `OAUTH_CONSENT_PAGE_HEADERS` from `@softure-ai/mcp-access` on `/:path*`: CSP
  `frame-ancestors 'none'` and `X-Frame-Options: DENY`.
- A `script-src` without `'unsafe-inline'` needs a nonce per request set in `proxy.ts` (Next.js inline scripts,
  `ThemeScript`). No `@softure-ai/*` package offers it; SOFTURE/AI#1726 (open, filed by another adopting app) asks
  for exactly that helper, and lists the static directives as app-side header config.

## Constraints
- Keep the consent page's `frame-ancestors 'none'` (a site-wide header on the same path replaces the page's own).
- No `form-action`: Chrome applies it to the consent form's redirect to the client's callback on another origin.
- No local nonce wiring (a package gap goes upstream). No release, tag, publish or deploy.

## Notes
- Research: the two upstream issues (SOFTURE/AI#1726, #1729) and `next.config.ts`; nothing else sets headers.
- Frame skipped: the split (static now, nonce upstream) is the one the upstream issue already describes.

## Decisions (auto)
- `object-src 'none'` and `base-uri 'self'` now; `default-src` is left out, because without a nonce-based
  `script-src` it would need `'unsafe-inline'` for scripts and add nothing.
- The policy is built from the package constant (extended, never copied), so a stricter consent policy in a later
  `@softure-ai/mcp-access` flows through.

## Summary
Every path sends `Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'self'` and
`X-Frame-Options: DENY`, built by `src/security/site-headers.ts` from `@softure-ai/mcp-access`'s consent headers.

## Done
#312 stays open for `script-src`, which waits for SOFTURE/AI#1726 (a nonce helper in `@softure-ai/security`); no
owner step, no release.
