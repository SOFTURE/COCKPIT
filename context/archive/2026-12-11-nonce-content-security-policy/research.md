# Research: nonce-content-security-policy

## How it works today
- `next.config.ts` → `src/security/site-headers.ts`: `Content-Security-Policy: frame-ancestors 'none'; object-src
  'none'; base-uri 'self'` and `X-Frame-Options: DENY` on `/:path*`. No `script-src`, so inline scripts run.
- `proxy.ts`: `createAuthGuard(...)` then `NextResponse.next()`; matcher skips `_next/static`, `_next/image`,
  `favicon.ico`.
- `app/layout.tsx` renders `<ThemeScript />` (inline, `@softure-ai/ui` 0.3.11 accepts `nonce`).
- No other inline script, `next/script` or `dangerouslySetInnerHTML` in `app/`, `src/`, `modules/`.

## The package helper (`@softure-ai/security` 0.2.16, `./csp`)
- `createCspProxy({ mode, development, … })`: `apply(request, response)` sets the policy on the response and, on a
  pass-through (`x-middleware-next`), forwards `content-security-policy` and `x-nonce` on the request. Skips
  redirects, prefetches, `/_next/static/`, `/_next/image`, `/favicon.ico`, `/api/`.
- Default policy: `default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic'; style-src 'self'
  'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; connect-src 'self'; object-src 'none';
  base-uri 'self'; frame-ancestors 'none'` (no `form-action`).
- `./testing`: `findScriptsWithoutNonce(html, nonce)`, `readCspNonce(policy)`.
- A nonce needs per-request rendering; reading `headers()` in the root layout makes every page dynamic (the build
  already lists every page as dynamic except the icons).

## Findings while trying it
- Playwright does not surface CSP console lines as console events; the document's `securitypolicyviolation` event
  does fire, so the e2e guard listens to that through an init script and an exposed function.
- With the policy enforced, every screen that parses a form reports `script-src blocked eval` from zod 4's JIT
  probe (`Function("")` in a try/catch, `globalConfig.jitless` skips it).

## Risks
- A third-party script or style added later is blocked: the e2e guard fails the spec that opens it.
- The OAuth consent page: the proxy's policy keeps `frame-ancestors 'none'` and sets no `form-action`.
