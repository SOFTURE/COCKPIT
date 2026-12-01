# Implementation review: hosted-site-deploys

Verdict: approve (auto).

## Drift from the plan
None. The platform read lives in `src/adapters/deploy/read-platform-deploys.ts`; `readDeploy` falls back to it when
the deploy workflow is missing or never ran; the list and the Production cards branch on `state.platform`.

## Findings
1. Suggestion, a platform deployment whose bot is not named shows "Hosting platform" (`name: null`) rather than
   failing the read. Accepted as built (schema keeps `name` nullable).
2. Suggestion, an `inactive` newest status (a superseded deployment) reads as passed; it can only be newest when the
   platform marked it so after a newer one was removed, and is never taken as live (only `success` is). Accepted.
3. Checked: only GET reads are added (`no-other-writes` unchanged and green); links are https only (zod `url` with
   protocol), tested with a `javascript:` link; a refused read (no Deployments permission) is `absent`, tested.
4. Checked: messages in `en` and `pl`, no inline copy; fixtures fictional (`example-org`, `platform.example.test`).

## Decisions (auto)
- No SOFTURE issue: nothing in the skills or the state contract needs to declare a hosting platform.
