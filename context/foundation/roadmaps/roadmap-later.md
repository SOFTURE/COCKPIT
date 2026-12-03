---
project: "COCKPIT"
roadmap: later
version: 1
status: waiting
backlog: context/backlog/roadmap-later/
trigger: "the owner picks an item up"
updated: 2026-12-03
---

# Roadmap later: what the owner put off

> Queued (WORKFLOW §5.1). Never promoted as a whole; an item leaves it when the owner raises it.

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **LT-1** | `plan-board-drag-between-columns` | the owner drags a Board card between Backlog and "Next" instead of using its menu | — | autonomous | blocked (SOFTURE/AI#1631: theme-notion's Board has no grouped, folding column sections) |

## Items

### LT-1: Drag a card between Backlog and Next
- **Change ID:** `plan-board-drag-between-columns`
- **Status:** blocked (SOFTURE/AI#1631: theme-notion's Board has no grouped, folding column sections)
- **Outcome:** on a pointer device the owner drags a Board card from Backlog to Next (into a chosen place) and back,
  using the theme's board part; derived columns refuse a drop; the "Move to…" menu stays for keyboard and phone.
- **From:** PL-5 in the roadmap plan-board (`foundation/archive/2026-12-03-roadmap.md`), carried at its close
  (2026-12-03) because the theme's Board cannot hold the Board's roadmap groups yet.
- **Prerequisites:** — (PL-2 is done)
- **Touches (estimate):** `package.json` (theme bump), `src/plan/plan-board.tsx`, `e2e/plan-picks.spec.ts`.
- **Size:** S
- **Tests:** e2e: drag a card from Backlog to the second place in Next, reload, same order; a drop on Sent is refused;
  the keyboard move announces the target column.
- **Input:** context/backlog/roadmap-later/plan-board-drag-between-columns/change.md

## Owner decisions and checks

The owner steps below were carried over from cockpit-v4 at its close (2026-11-26) and stay in the owner queue until
they are settled.

- [x] **CMP-12**: turn the digest on: in Resend verify the sending domain and create an API key; in the `production` environment set the secrets `RESEND_API_KEY` and `MAILING_UNSUBSCRIBE_SECRET` (`openssl rand -base64 32`) and `DIGEST_RECIPIENTS` (`SOFTURE_EMAIL_KEY_SECRET` is already set), and the variables `MAIL_FROM` and optionally `DIGEST_AT`; after the following deploy the run checks the first digest and its unsubscribe link (README, "The digest in production"). Today these secrets are empty (deploy run 45375144586). (carried over from cockpit-v2) — declined: owner in the project chat, 2026-12-02 (change `remove-mail-sending`)
  - What follows: COCKPIT sends no mail. The digest, its unsubscribe page and route, the mailing module and mailed invitations are removed; migration `projects/0020` drops the `digest` and `mailing` schemas; teammates are added with `create-account`. The mail secrets left in the `production` environment are no longer read.
- [x] **CMP-20**: to invite teammates, run `npx softure-deploy run --host=<ssh alias> grant-role --email=<owner> --role=admin --commit`; the invitation mail needs the digest's mail settings above (carried over from cockpit-v2) — declined: #219 (no teammates are invited at this stage; the owner works alone, so nothing follows)
- [x] **CMP-18**: to publish the CLI, store a granular npm token (read and write on the `@softure-ai` scope) as `NPM_TOKEN` in the `npm` environment and give the word to publish `@softure-ai/cockpit` 0.7.0 (`publish-cli` has never run) (carried over from cockpit-v2) — done: #218
- [x] Publish the CLI: run `publish-cli` (Actions, publish-cli, Run workflow, branch `master`) to publish `@softure-ai/cockpit` 0.7.0; the owner gave the word and stored `NPM_TOKEN` in #218, but the agent's dispatch of the workflow was refused by its harness, so the run needs the owner's click (follows the settled CMP-18 entry). A version already on npm stops the run before it publishes. — done: publish-cli run 46835404542 (2026-12-02) published `@softure-ai/cockpit@0.7.0` with provenance, after the owner opened the organization secret `NPM_TOKEN` to public repositories
- [x] **CMP-21** (optional): to show health from observability, set the variable `GRAFANA_URL` and the secret `GRAFANA_TOKEN` (a Grafana service account that may read alert rules) in the `production` environment; today `GRAFANA_TOKEN` is empty (carried over from cockpit-v2) — declined: #220
  - What follows: health from observability stays off; COCKPIT shows no Grafana alert state for the watched projects. COCKPIT's own telemetry is unaffected: `OTEL_EXPORTER_OTLP_ENDPOINT` is set (deploy run 46679655524, 2026-12-01), while `GRAFANA_TOKEN` was still empty in that run. Turning it on later needs a new owner word.
  - Reversed (owner, 2026-12-01): the owner wants health from Grafana after all and creates the token; the work and the open owner entry moved to the roadmap grafana-health (`foundation/roadmap.md`, GH-1..GH-4, owner entry GH-1; closed in `foundation/archive/2026-12-02-roadmap.md`).
- [x] **CT-10**: before the release that carries CT-10, set the secret `ROUTINE_TOKEN_SECRET` (`openssl rand -base64 32`; never change it afterwards, or every stored routine token has to be pasted again) in the `production` environment; then, per project, set up its COCKPIT command routine (`routines/cockpit-command.md` of `@softure-ai/skills` 0.40), paste the fire URL and token on the project's Routines tab and press Test (carried over from cockpit-v4) — done: #217 (verified 2026-12-01: broadcast 5e474107 fired 11 projects' COCKPIT command routines with HTTP 200, so `ROUTINE_TOKEN_SECRET` decrypts the stored tokens; SOFTURE/AI has no routine)
