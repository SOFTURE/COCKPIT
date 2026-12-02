---
change_id: remove-mail-sending
title: "COCKPIT sends no mail: the digest, its unsubscribe pages and mailed invitations are gone"
status: archived
roadmap_item: null
branch: claude/project-thread-70mac7
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
COCKPIT sends no mail and carries no mail setup. The daily digest (FR-12), its one-click unsubscribe page and route,
the mailing module and its settings leave the app, the deploy and the docs; the digest's and the mailing module's
tables leave the database through a forward-only migration. Teammates (FR-16) stay, without mailed invitations: the
operator creates a teammate's account (`create-account`, optionally `grant-role`) and Settings → Team lists and
removes members.

## Context
The owner's word in the project chat (2026-12-02, translated): "do we use mail in this project? I think not; remove
that whole thread from the project, unless we use it, then tell me". A lookup found mail used only by the digest
(CMP-12, module `digest`, `@softure-ai/mailing`, `/unsubscribe`) and by the team invitation mail (CMP-19). Production
never sent a mail: `RESEND_API_KEY` was never set (deploy run 45375144586), and the owner declined inviting teammates
(CMP-20, #219). The owner entry `oq-fa24ed88ed` (CMP-12, turn the digest on) waits in the queue and is settled "no"
by this change.

## Constraints
- Forward-only migration; the dropped tables held no mail ever sent (the digest log holds snapshots only).
- No product change beyond removing mail: the team screen keeps members and remove.
- Every CI job green before the merge; the e2e stays as stable as it is (no retry, no loosened assertion).
- No release, tag, publish or deploy (the coordinator runs one batch release).

## Notes
- Frame skipped: the owner gave the outcome and the lookup confirmed nothing else uses mail.
- Archived 2026-12-02: COCKPIT sends no mail; owner entry CMP-12 settled as declined.

## Done
- No mail is sent or configured: the digest, the unsubscribe page and route, the mailing module and mailed
  invitations are removed; migration `projects/0020` drops the `digest` and `mailing` schemas.
- Owner entry `oq-fa24ed88ed` (CMP-12) settled: declined by the owner in the project chat on 2026-12-02.
