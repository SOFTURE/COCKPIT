# Plan: one-inbox-count

## Approach
1. `build-inbox.ts`: `InboxSection`, `getInboxSection`, `isWaitingRow`, `isAnsweredRow`, `countWaitingRows`;
   `Inbox.unansweredCount` and a new `answeredCount` come from them.
2. Every counter uses them: `buildInboxTabs`, `countUnansweredByProject`, the digest snapshot, the inbox page, the
   project page tab and `EntriesSection`.
3. The inbox page gets a card "Answered, waiting for the project" between Waiting and Put off; the project page a
   sub-group in the same place. Messages in `en` and `pl`.
4. E2e lookups of an answered row read the answered list; a new e2e asserts the counters agree.

## Key decisions
- "Waiting" means unanswered, as the sidebar already counted; answered rows stay visible but apart, never counted as
  waiting.

## Phase 1: One definition of waiting
- Files: as change.md's Owns.
- Mode: TDD for the classification and counters; e2e after.
- Done when: unit and e2e listed in change.md pass; gates green; PR CI all green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: One definition of waiting

#### Automated
- [x] 1.1 Shared classification and counts in build-inbox — d6c2304
- [x] 1.2 Every counter and list uses it; answered group on the inbox and the project page — d6c2304
- [x] 1.3 E2e: sidebar, tabs and heading agree after an answer; answered rows in their group — d6c2304
- [x] 1.4 Gates green: typecheck, lint, unit, e2e — d6c2304 (verified by agent: vitest 1316 passed; playwright 147 passed)
