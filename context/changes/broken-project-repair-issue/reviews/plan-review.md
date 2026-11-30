# Plan review: broken-project-repair-issue

Verdict: approve (auto).

## Findings
1. Warning, the action must not trust reasons from the form: a stale page could file a repair for a project that is
   healthy again. Accepted: the action computes the reasons on the server and refuses `repair.not_broken`.
2. Warning, extracting `PromoteForm`'s body could change the promote controls (data attributes, compact link on a
   phone). Accepted: `PromoteForm` keeps its props and attributes; the promote e2e and unit tests run unchanged.
3. Suggestion, the item names the marker `cockpit: {"repair": ...}`; that form collides with the answer marker the
   project's skill acts on. Accepted: `cockpit-repair:` (Decisions (auto) in the roadmap).
4. Suggestion, listing cockpit issues on every page view of a broken project costs one forge call; limit it to the
   Error tab being shown. Accepted.

## Decisions (auto)
- One write only (the cockpit issue); read-only otherwise toward the watched repository.
- User-visible text through `messages/en.ts` and `messages/pl.ts`; theme components and tokens only.
- Generic and fictional fixtures only. No release, tag, publish or deploy.
