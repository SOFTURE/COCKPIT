# Plan review: broken-project-error-tab

Verdict: approve (auto).

## Findings
1. Warning, specs that open a broken fixture project without `?tab=` and expect Waiting (kappa-app, pr-checks-app,
   history-full-app) now land on Error. Accepted: run the whole e2e suite before READY and fix each spec by naming
   its tab.
2. Warning, `loadOverview` is cached by its argument; the page must pass the same `loadInbox()` result the layout
   got (both cached per request) or the overview is built twice. Accepted: call `loadInbox()` (cached) and pass it.
3. Suggestion, a project whose read is `ok` but whose stored state no longer parses is `state_unreadable` with no
   `failure`; the row then shows only its sentence. Accepted: `failure: null` in the reason's evidence.
4. Suggestion, the tab's icon: the roadmap allows `CircleAlert` or the broken status's own; use the status's own
   (`CircleX`) so the tab and the projects list read alike. Accepted.

## Decisions (auto)
- Read-only toward watched repositories; nothing is written in this item.
- User-visible text through `messages/en.ts` and `messages/pl.ts`; theme components and tokens only.
- Generic and fictional fixtures only.
- No release, tag, publish or deploy without the owner's word.
- Every CI job green before the merge; master CI checked green after it.
