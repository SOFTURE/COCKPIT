# Plan review: cloudflare-beacon-csp

Verdict: approved, no findings.

- Dropping `'strict-dynamic'` is what the package documents for an edge-injected script; the nonce still covers
  Next's inline scripts and `'self'` its chunks, so nothing the app loads today loses its permission.
- Hosts are exact origins (`https://static.cloudflareinsights.com`, `https://cloudflareinsights.com`), no wildcards.
- `'self'` in `script-src` now matters (it was ignored under `'strict-dynamic'`): every script served from the app's
  origin runs. Same origin serves only the app's own bundle; acceptable and what the issue asks.
- The e2e proof rewrites the HTML in the test, never the app, so production code carries no test hook; the stubbed
  beacon URL means no network call to Cloudflare from CI.
- The existing guard test (inline handler blocked) stays and still proves enforcement.
