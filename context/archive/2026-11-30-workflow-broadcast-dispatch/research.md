# Research: workflow-broadcast-dispatch

Master 8b332c4, 2026-11-30.

## How it works today
- `sendBroadcast` (`src/broadcast/send-broadcast.ts`) validates the title and body, resolves the picked keys against
  the watched repositories (`findRepositories`, which also holds each repository's `defaultBranch`), stores the
  broadcast once by its form id (`saveBroadcast`, insert-or-read), then sends `SEND_CONCURRENCY` projects at a time.
  Each send is claimed first (`holdSend` → `claimSend`, unique on broadcast and project); a `sent` send is left alone,
  a live `creating` one is "in progress", a failed or stale (`STALE_SEND_MS`, 10 min) one is taken over
  (`takeOverSend`, conditional on status and time). Issue sends then look for the broadcast's marker before creating,
  check the `cockpit` label, create, adopt a created issue on a lost answer, and fire the project's routines.
  `retryBroadcastSend` refuses a `sent` send and otherwise runs the same per-project path.
- Storage (`modules/projects/broadcasts.ts`, migrations 0005, 0006, 0014): `broadcasts` (`body` NOT NULL with a length
  check, `origin`, `origin_client`), `broadcast_sends` (`status in ('creating','sent','failed')`, `failure`,
  `failure_token`, issue columns, `CHECK` that `sent` has an issue and `failed` a reason).
- Forge client (`src/forge/client.ts`): one `post` (issue creation), which treats an empty 2xx answer as
  `invalid_answer`; `toFailure` maps 404 → `not_found`, 401 → `unauthorized`, 403 → `refused` (or `rate_limited` with
  no budget), 429 → `rate_limited`, other 4xx (422) → `refused` with its status, 5xx and network → `unavailable`
  (status lost). `requestJson` (`@softure-ai/core`) answers a 204 as success with an `undefined` body.
- Token router (`src/forge/token-router.ts`): `onRepository` tries the repository's token first and moves on only on
  `refused`, `not_found`, `unauthorized` (the forge did nothing); a refusal is labelled with its token.
- NFR-7 guard: `tests/forge/no-other-writes.test.ts` calls every `ForgeClient` method (a mapped type, so a new method
  fails the type check until listed) and allows only the issue POST.
- Pages: `app/(app)/broadcast/page.tsx` (tabs New / Sent; list rows with `BroadcastOriginBadge`),
  `[id]/page.tsx` (message card, then one `SendRow` per project), `actions.ts` (zod-parsed form, `sendBroadcast`,
  retry, delete). View `build-broadcast-view.ts` (states `sending | sent | done | failed`, failures from a fixed list),
  `send-status.tsx` (`ResultBadge`), `send-row.tsx` (details: reason, token, last tried). The theme has `Tabs`
  (segmented default variant) and `Select`.
- Other readers of `StoredBroadcast.body`: the MCP reads (`src/mcp/broadcast-reads.ts`), the scheduled tasks
  (issue broadcasts only).
- The scan already reads workflow runs (`src/forge/runs.ts`), so the tokens hold `Actions: read`; listing workflows
  (`GET /repos/{o}/{r}/actions/workflows`) needs nothing new. Dispatch needs `Actions: write` (owner step).
- e2e: `e2e/fake-forge.ts` serves the fictional repositories and records created issues at `/__issues/<repo>`;
  `e2e/broadcast.spec.ts` covers the issue broadcast.

## Answers to the unknowns
- Lost answer: GitHub's dispatch endpoint takes `return_run_details: true` and then answers `200` with
  `workflow_run_id`, `run_url` and `html_url` (a `204` without it). COCKPIT asks for it and stores the run id and URL
  when they come (WD-3 builds on them), and accepts a bare `204`. A takeover cannot tell whether a dispatch that lost
  its answer ran, so a stale `creating` workflow send is marked `failed` with `dispatch_unknown`, never dispatched again
  by itself; a network failure with no status is also `dispatch_unknown`. A resubmitted form leaves a
  `dispatch_unknown` send alone; only the owner's Retry dispatches it again.
- Where the kind lives: columns on `broadcasts`: `kind` (`issue` | `workflow`), `workflow_path`, `workflow_inputs`
  (jsonb object of strings), `body` nullable, with one CHECK per kind. The ref is per project (each repository's
  default branch), so it is stored on the send (`dispatch_ref`), with `failure_status` (the HTTP status of a failed
  dispatch), `run_id` and `run_url`. `broadcast_sends.status` gains `dispatched`.

## Risks
- A second dispatch after a lost answer: the claim and the `dispatch_unknown` rule guard it.
- RP-3 may take migration 0015 at the same time: whoever merges second renumbers.
