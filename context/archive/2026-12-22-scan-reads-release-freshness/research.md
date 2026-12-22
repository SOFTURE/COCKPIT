# Research: scan-reads-release-freshness

Read on master 7be38ad (2026-12-22). #370 is open as pull request #375: it does not touch `src/adapters/**`, only
`e2e/fake-forge.ts` in this item's estimate, so this change need not wait for it.

## Where the facts come from
- **Last release:** `src/scan/forge-facts.ts` already asks `releases/latest` for every project (no draft, no
  prerelease) and the overview shows it. The deploy adapter picks its own from the release list and does not skip
  prereleases. Handing the scan's answer to the adapters costs no request and makes both name one release.
- **Merged since:** `read-waiting.ts` compares `<tag>...<branch>` for a project with a deploy workflow. The same answer
  lists `files` (first 300, with `status` and `patch`) and `behind_by`, unread today.
- **Titles:** GitHub's merge commits carry the pull request's title in the body ("Merge pull request #1 from a/b",
  blank line, title); merges made through the API here also use "Merge pull request #1: title"; a squash commit is
  "title (#1)". roadmap-sync commits are direct pushes titled `docs(roadmap): …`, some ending in an issue number.
- **Packages:** `read-packages.ts` reads `package-lock.json` on the main branch; nothing reads it at a tag.
- **Deploys:** the deploy workflow's runs carry `event` and `head_branch`; the release reports name each run's environment.

## Unknowns answered
- **Roadmap items: the changes archived since the tag.** `context/state.json` leaves done rows out, and its derived
  release entry is what #370 takes away. The comparison's `files` show each `context/archive/<date>-<id>/change.md`
  added or moved there, and its patch shows `roadmap_item`. Checked against two real comparisons of this repository
  (259 and 281 files): every archived change's patch carried its `roadmap_item` line, a later edit of an old archive
  showed as `modified`. No extra request.
- **One adapter, the deploy one.** A separate adapter would repeat the comparison for every project with a deploy
  workflow. Cost of staying in it: a project without a deploy source needs a stored value without a last deploy, so
  `last` becomes nullable and the deploy screens treat null as "no deploy source", as `absent` today.

## Budget (NFR-2)
- 20% of 5000 requests an hour, 30 projects, a scan every 30 minutes: 16 requests per project and scan.
- The main branch's `package-lock.json` would be read by two adapters in one scan; one memo per project scan avoids it.

## SOFTURE modules
None covers this; `@softure-ai/testing` `fakeFetch` scripts the forge in tests.

## Risks
- A comparison lists at most 250 commits and 300 files: counts from a cut answer are lower bounds.
- Values stored by the previous version lack the new facts: the field is optional.
