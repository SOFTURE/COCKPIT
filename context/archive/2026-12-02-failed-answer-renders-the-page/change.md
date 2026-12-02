---
change_id: failed-answer-renders-the-page
title: "A failed answer renders the page again, so a refresh during the send cannot leave the entry on Sending"
status: archived
roadmap_item: null
branch: claude/project-thread-mv4rmu
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
An answer that fails (no cockpit label, the forge down) always leaves the entry's dialog open with the failure under
the form, even when the page refreshed during the send; master CI's 4-worker e2e run is green again.

## Context
Master CI on 6873ec7 (run 46938596272, step "e2e under load") failed `e2e/answer.spec.ts:110` at line 117: the dialog's
status was empty and the dialog showed the entry as "Sending" with no form (page snapshot in the run log). The server
logged `decisions.label_missing` for the answer two seconds before the check began.

Reproduced locally, every time: the header's refresh (a scan had ended, CT-9) asks for the page; the answer is sent
while that request is on its way; the server renders the refresh while the answer holds its claim (`creating`), so the
render shows the entry as sending; the router applies that render after the answer's result. The form, with the
failure it held, is gone, and since a failed answer did not revalidate, nothing renders the page again: the dialog says
"Sending" for good. A user sees the same: a stuck spinner and no reason.

PR CI on 6f991f2 (run 46949318143, "e2e under load") also failed `e2e/settings.spec.ts:75` ("log out signs the owner
out"): after the click on Log out the test opened `/settings` at once, and the page snapshot shows it still signed in
(the Main navigation, no Email field). The logout is a server action that clears the session and then redirects to
`/login`; a navigation started before it lands cancels it. The test now waits for the redirect to `/login` first.

## Constraints
- No retries, no longer waits: the e2e reproduces the race on purpose (the browser holds the refresh, the fake forge
  holds the label read) and fails without the fix.
- No release, tag, publish or deploy.

## Notes
- Research skipped: the failing run's snapshot and log, the router's action queue in `next` and the local reproduction
  above are the investigation.
- Frame skipped: a bug with a measured cause.

## Done
- Fix and reproduction in 2929e34; gates green (unit 1531/1531); full e2e with 4 workers 186/186.
- The logout test waits for the logout's redirect before it opens `/settings` (settings spec 6/6).
