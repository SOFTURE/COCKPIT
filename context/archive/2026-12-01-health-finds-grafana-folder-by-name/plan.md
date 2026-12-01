# Plan: health-finds-grafana-folder-by-name

## Approach
1. `src/adapters/observability/find-grafana-folder.ts`: `findRulesFile` tries the known paths in order
   (`ops/grafana/rules.json`, `grafana/alert-rules.json`, `grafana/pl/alert-rules.json`), first found wins; a
   rate limit, an unreadable or an invalid file stops the search (no fallback). `getFolderUidByName` turns the
   repository name into kebab case.
2. `grafana-rules.ts` keeps the group's `file` as `folderTitle` on each rule state.
3. `readHealth`: a file names the folder (`source: {kind: "file", path}`); without one the kebab-case name does
   (`source: {kind: "name"}`). Every rule in the folder counts (a rule without a folder uid still matches by the
   file's uids). A file whose folder is empty reads `rules_not_applied`; a name whose folder is empty, or a backend
   that fails for a name, reads `absent`.
4. The stored value gains an optional `origin`: `{source, folderTitle, alertsUrl}`; `alertsUrl` is built in the scan
   from `GRAFANA_URL` (only the worker has it).
5. `HealthDetails` shows a quiet "Source" row (folder title and how it was found) and an external link
   "Alerts in Grafana"; copy in `messages/en.ts` and `messages/pl.ts` (`health` block only).
6. README documents the order and the token (Viewer role service account).

## Key decisions
- Source is a discriminated union (`file` with its path, or `name`) instead of a `file:<path>` string: typed, same
  meaning.
- A backend failure during the name fallback reads `absent`: without an answer COCKPIT cannot tell that the project
  has a folder, and a projects list full of "Health unknown" for apps outside Grafana would mislead.
- The alert list link is stored with the read, so the app container needs no `GRAFANA_URL`.

## Phase 1: Folder resolution, source and the Source row
- Files: as change.md's Owns, plus `e2e/fake-forge.ts` (rules file path per repository, a name-only folder).
- Mode: TDD for the resolver and `readHealth`; view tests after the markup; e2e after.
- Done when: the tests change.md lists pass; gates green; screenshots at 1280 and 390 px, light and dark,
  inspected; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Folder resolution, source and the Source row

#### Automated
- [x] 1.1 Folder resolution: known paths in order, kebab-case name fallback — 28f65e7
- [x] 1.2 Health from every rule of the folder, with its source, folder title and alert link — 28f65e7
- [x] 1.3 Source row and Grafana link on the Production tab; copy in both dictionaries; README — 28f65e7
- [x] 1.4 E2e: a file at grafana/alert-rules.json and a project without a file both show health — 28f65e7
- [x] 1.5 Gates green: typecheck, lint, unit, e2e — 28f65e7 (verified by agent: unit 1333/1333, e2e 148/148)

#### Manual
- [x] 1.6 Screenshots at 1280 and 390 px, light and dark, inspected — 28f65e7 (verified by agent: cockpit/evidence/health-finds-grafana-folder-by-name/01-source-file, 02-source-name at 1280/390 light/dark)
