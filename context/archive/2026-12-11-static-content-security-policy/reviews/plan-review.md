# Plan review: static-content-security-policy

Verdict: approve (auto).

- `object-src 'none'` and `base-uri 'self'` cannot block anything the app renders (no plugins, no `<base>`).
- The consent page keeps `frame-ancestors 'none'` through the same constant; a test guards every directive of it.
- `form-action` is left out on purpose, with a test, for the OAuth consent redirect.
- The rest of #312 (`script-src`) is tracked upstream; the issue stays open with a comment.
