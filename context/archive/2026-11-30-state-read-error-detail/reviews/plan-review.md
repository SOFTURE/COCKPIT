# Plan review: state-read-error-detail

Verdict: approve (auto).

## Findings
1. Warning, a path key comes from the project's file and could carry markdown or a `<!--` marker into the repair
   issue. Accepted: every mismatch goes through `toCode` in the issue; the page renders it as React text.
2. Warning, `recordRead` keeps the last good state with `coalesce`; doing the same for the detail would keep a stale
   detail after a good read. Accepted: the detail is always overwritten (null clears).
3. Suggestion, the migration number can clash with a parallel change. Accepted: checked open pull requests and pushed
   branches before writing it; re-check before the merge.
4. Suggestion, a stored detail of an unexpected shape (a future version, a hand edit) must not break the page.
   Accepted: `findReads` narrows it with zod and reads anything else as null.

## Decisions (auto)
- One migration, forward only, with its rollback in the header.
- User-visible text through `messages/en.ts` and `messages/pl.ts`; theme components and tokens only.
- Generic and fictional fixtures only. No release, tag, publish or deploy.
