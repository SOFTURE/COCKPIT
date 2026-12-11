# Plan review: security-0-2-16

Verdict: approved, no findings.

- The plan moves the one package that carries `css-what` 6; no other dependency path leads to `css-what`
  (`npm ls css-what` on the baseline shows the single path through `@softure-ai/security`).
- The packages that move transitively (`css-select`, `domutils`, `domhandler`, `htmlparser2`, `entities`) are not
  imported by COCKPIT code (grep over `*.ts`/`*.tsx`), so the existing suite and e2e cover the change.
- No `overrides` block: the fix comes from the package, as AGENTS.md requires.
- The CSP nonce entry in the same release stays out of scope (#312 owns it).
