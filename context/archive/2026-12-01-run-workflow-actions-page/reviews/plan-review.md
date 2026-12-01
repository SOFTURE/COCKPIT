# Plan review: run-workflow-actions-page

Verdict: approve (auto).

## Findings
1. Warning, other specs and the scheduled page link to `/broadcast/<id>`: scheduled sends are issue broadcasts only,
   so their links stay; `getBroadcastPath` is still used there so a future scheduled run lands right. Accepted.
2. Warning, the MCP `list_broadcasts` answer can include workflow runs; its URL field comes from the send tool only
   (issue). The `/broadcast/<id>` redirect covers any old or shared link. Accepted.
3. Suggestion, keep the `data-broadcast-workflow-*` test hooks so the WD e2e stays one diff of paths. Accepted.
4. Suggestion, `revalidatePath` on retry and delete must cover `/actions` too, or the runs list shows a deleted run.
   Accepted.

## Decisions (auto)
- Read-only toward watched repositories beyond the existing dispatch; no new write.
- User-visible text through `messages/en.ts` and `messages/pl.ts`; theme components and tokens only.
- No release, tag, publish or deploy without the owner's word.
- Every CI job green before the merge; master CI checked green after it.
