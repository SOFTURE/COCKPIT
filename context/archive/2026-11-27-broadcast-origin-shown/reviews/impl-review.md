# Implementation review: broadcast-origin-shown

Verdict: approve (auto).

- Drift from plan: none. Migration 0013 (number shifted from the roadmap's 0012, already taken on master), storage,
  `sendBroadcast` input, view, one shared badge on the list and the detail page, copy in `messages/`.
- Correctness: the default only fills existing rows and is dropped in the same migration; the client CHECK keeps a
  name off panel rows and refuses an empty one; `retryBroadcastSend` reads the stored row and needs no origin.
- Tests: migration rollback + rerun on old rows, refusal without an origin and of bad origin/client pairs; storage of
  MCP with a trimmed client, blank as null, none for the panel; view and badge for both origins and the unknown client;
  e2e on the list and the page, row-scoped "no badge" for a panel broadcast, the 390 px overflow check over the list.
- Layout: quiet gray theme tag on the identity's details line next to the time on the list, and next to the sender
  in the page header; evidence at 1280 and 390 px, light and dark, looked at (wraps cleanly on a phone).
- Language gate: no non-English text outside `messages/pl.ts`.

## Decisions (auto)
- No further findings.
