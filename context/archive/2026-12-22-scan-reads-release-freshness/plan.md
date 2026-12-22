# Plan: scan-reads-release-freshness

## Approach
The deploy adapter stores one more optional field, `freshness`, computed from the release the scan already read, the
comparison it already makes and the lockfile at the release tag. RF-2 and RF-3 read it through one function,
`getReleaseFreshness(reads, key)`. Rejected: a separate adapter (it repeats the comparison), reading each archived
`change.md` (one request per change), the state's release entry (#370 removes it).

## Contract
```
freshness?: {
  autoDeploy: boolean
  lastDeploy: { result, at } | null                  // the newest production deploy
  release: { kind: "unknown" } | { kind: "none" }
         | { kind: "published", tag, publishedAt: string | null, unreleased: {
               pullRequests: { count, isLowerBound, hasSecurityFix } | null
               items: { count, isLowerBound } | null
               packages: { name, released: string | null, current: string | null }[] | null } }
}
```
Null is "could not be read", never zero.

## Phase 1: The facts (TDD)
- `src/adapters/contract.ts`, `src/scan/forge-facts.ts`, `src/scan/scan-projects.ts`: the adapters get the scan's latest
  release (`latestRelease`); a scan without it is `unknown`.
- `src/forge/remember-files.ts` (new): one project scan reads each JSON file once; wrapped around the adapters' client.
- `src/adapters/packages/read-lockfile.ts` (new): the lockfile reader taken out of `read-packages.ts`.
- `src/adapters/deploy/merged-changes.ts`: titles from the three message shapes; automation left out; package updates
  told apart; security titles.
- `src/adapters/deploy/archived-items.ts`, `unreleased-packages.ts`, `read-unreleased.ts`, `freshness-state.ts` (new).
- `read-waiting.ts` takes the comparison instead of reading it; `read-deploy.ts` puts it together for every project
  kind; `deploy-view.ts` shows nothing for a value without a last deploy and exports `getReleaseFreshness`.
- Done when: the item's unit matrix is green and typecheck and lint pass.

## Phase 2: The budget and the whole suite
- `tests/scan/scan-forge-requests.test.ts`: the requests of one project's scan with every adapter, at a ceiling.
- `CHANGELOG.md`; the full unit suite, the build and the e2e of the screens that read these values.
- Done when: every gate is green and the requests before and after are written in `change.md`.

## Decisions (auto)
- Deploys page: its count is `pullRequests` plus the package updates, so it leaves out the same automation as the new
  facts and still never says "nothing waits" over a bump.
- Auto-deploy by workflow: a push run on the main branch and no run on a release tag among the runs read; a project that
  does both (staging on push, production on release) is released by hand.
- A comparison that lists every file, without `package-lock.json`, on a tag the main branch contains: no package moved,
  and the two lockfile reads are saved.
- No lockfile on either side: no packages. A lockfile on one side only: unknown, since the versions cannot be compared.
- Installed `@softure-ai/*` packages count, direct or not; a workspace link has no version and is not a package bump.
- Items are distinct `roadmap_item` ids; a change whose patch the forge left out makes the count a lower bound.
- Deploy runs or platform deployments that cannot be read keep today's `unknown` for the whole adapter.

## Progress
### Phase 1: The facts
#### Automated
- [x] 1.1 Unit matrix of merged changes, items, packages, project kinds, failures and stored values (`merged-changes`, `archived-items`, `release-freshness`, `deploy-view`, `remember-files` tests; two real comparisons of this repository read as expected) — 6009c13
- [x] 1.2 typecheck and lint green (commit hook) — 6009c13
### Phase 2: The budget and the whole suite
#### Automated
- [x] 2.1 The request ceiling test, with before and after recorded in `change.md` — 6009c13
- [x] 2.2 2025 unit tests, the build and the full e2e green — 4410386
