# Plan review: eslint-10

Verdict: approved, no findings.

- The plan covers the two packages that move and every gate; no pin outside `package.json` names the ESLint version
  (checked `.github/workflows/`, `Dockerfile`, `lefthook*.yml`, `context/workflow.json`).
- The override is scoped to the three plugins whose peer range caps at 9, rather than `legacy-peer-deps`, which was
  tried and dropped unrelated peers from the lockfile.
- Overriding a peer range is only safe if the plugins still run: criterion 1.2 proves each plugin reports under
  ESLint 10 instead of assuming a green lint means the rules ran.
- The e2e guards in `eslint.config.mjs` (`no-restricted-syntax`, `softure/shown-locators`) are core or SOFTURE rules
  and keep running; lint stays at `--max-warnings 0`.
