# Plan: cli-trusted-publishing

## Approach
Pin the token-free publish with a guard test first, then rewrite the publish step of `publish-cli.yml` to OIDC with
npm 11, update the workflow header, the README paragraph and the changelog, and raise the version to 0.7.1.

## Phase 1: Trusted publishing

- Files: `.github/workflows/publish-cli.yml`, `tests/ci/publish-cli-trusted-publishing.test.ts` (new), `README.md`,
  `CHANGELOG.md`, `package.json`, `package-lock.json`.
- Mode: TDD (the guard is red against the token-based workflow, green after).
- Done when: the guard is green; typecheck, lint and test are green; `scripts/cli-publish-dry-run.sh` packs
  `@softure-ai/cockpit@0.7.1`; the pull request's CI is green.

After the merge (owner's word for one run): dispatch `publish-cli` on `master`, then check `npm view` shows 0.7.1 with
a provenance attestation.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Trusted publishing

#### Automated
- [ ] 1.1 Guard `tests/ci/publish-cli-trusted-publishing.test.ts` red against the token-based workflow, green after
- [ ] 1.2 Version 0.7.1 in `package.json` and `package-lock.json`; the dry run packs `@softure-ai/cockpit@0.7.1`
- [ ] 1.3 Gates green: typecheck, lint (language scan), test
- [ ] 1.4 `npx softure-skills doctor`: context/ contract OK
