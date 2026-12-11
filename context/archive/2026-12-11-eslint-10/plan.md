# Plan: eslint-10

## Approach
Move `eslint` and `@eslint/js` to 10.x, let the three plugins that still cap their peer range at 9 resolve against the
root ESLint through scoped npm `overrides`, prove those plugins still report under ESLint 10, and run every gate.

## Phase 1: Upgrade

- Files: `package.json`, `package-lock.json`.
- Mode: test-after (no project code changes; the probe is a throwaway file, never committed).
- Done when: a clean `npm ci` installs ESLint 10 with no deprecation warning; a probe file that breaks one rule of each
  plugin (react, react-hooks, import, jsx-a11y, @next) gets a report from each; typecheck, lint and test are green; the
  doctor exits 0; the pull request's CI (gates, e2e, deploy-dry-run, cli-package, context-doctor) is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Upgrade

#### Automated
- [x] 1.1 Lockfile resolves `eslint` 10.16.0 and `@eslint/js` 10.0.1 (`npm ls`: every plugin dedupes onto the root
  ESLint); `rm -rf node_modules && npm ci` prints no warning (`added 564 packages`, no `npm warn`) — 2cedca5
- [x] 1.2 Probe file under ESLint 10 reports `react/jsx-key`, `react/no-unescaped-entities`,
  `react-hooks/rules-of-hooks`, `react-hooks/exhaustive-deps`, `import/no-anonymous-default-export`,
  `jsx-a11y/alt-text`, `jsx-a11y/aria-props`, `@next/next/no-img-element`, `@next/next/no-html-link-for-pages`
  (all nine reported; probe deleted, never committed) — 2cedca5
- [x] 1.3 Gates green: typecheck, lint (`eslint . --max-warnings 0` + language scan), test (221 files, 1755 tests) — 2cedca5
- [x] 1.4 `npx softure-skills doctor` exit 0 — 2cedca5
