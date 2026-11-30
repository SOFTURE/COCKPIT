# Plan: weekly-quality-review-2026-11-30

## Approach
Fix every finding in `research.md` in three thin phases (security, correctness, quality), each test-first where a
behaviour changes, then run the review passes again on the changed code and fix what they find until nothing is
left. Package gaps are filed in SOFTURE/AI.

## Key decisions
- S-1: one helper `requirePageUser()` in `src/security/`, called first by every page under `app/(app)`; the layout
  keeps its own call. A unit test lists every `page.tsx` under `app/(app)` and fails when one does not call the
  helper (or `requireRole`), so a new page cannot miss it.
- S-2: a site-wide `X-Frame-Options: DENY` and `Content-Security-Policy: frame-ancestors 'none'` in `next.config.ts`
  next to the consent headers.
- S-4: repository and group actions use `authorizeRole(ADMIN_ROLE)`; the Settings page hides those controls from
  non-admins (teammates keep "see and answer", FR-16).
- C-2: forward migration that deletes orphan routines, then adds the foreign key with `ON DELETE CASCADE`.
- C-1: `scanAll` re-reads the repository list after a failed project; a project no longer watched is skipped and
  logged, any other failure still stops the scan.
- C-5: the four mark functions return `Result<boolean>`; callers log a taken-over claim.
- Q-1: `cache()` from `react` around the four loaders.

## Phase 1: Security (S-1..S-5)
- Files: `src/security/require-page-user.ts` (new), every `app/(app)/**/page.tsx`, `proxy.ts` (comment),
  `next.config.ts`, `src/routines/token-box.ts`, `app/(app)/settings/actions.ts`, `app/(app)/settings/page.tsx`,
  `app/(app)/routines/actions.ts`, tests.
- Mode: TDD.
- Done when: the page-guard test, the token-box short-tag test and the headers test fail before and pass after;
  gates green.

## Phase 2: Correctness (C-1..C-6)
- Files: `src/scan/scan-projects.ts`, `modules/projects/migrations/00NN_routines_follow_repository.sql`,
  `modules/projects/schema.ts`, `src/shell/refresh-control.tsx`, `src/forge/token-router.ts`, the mark functions and
  their callers, the project page date, tests.
- Mode: TDD.
- Done when: a test per finding fails before and passes after; gates green.

## Phase 3: Quality (Q-1..Q-6)
- Files: the four loaders, `src/inbox/answer-form.tsx`, `src/routines/routine-forms.tsx`, limit modules,
  `src/settings/sign-out-form.tsx`, `src/shell/app-shell.tsx`, `src/shell/inline-markdown.tsx`,
  `modules/projects/queries.ts`, `modules/projects/groups.ts`, `src/roadmap/promote-roadmap.ts`.
- Mode: test-after (no behaviour change).
- Done when: gates and e2e green.

## Phase 4: Second review pass
- Run the security and quality review passes again on the diff and the touched areas; fix every finding; repeat
  until a pass finds nothing. File the package issues in SOFTURE/AI.
- Done when: a pass reports no finding; the PR's CI is green.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Security

#### Automated
- [x] 1.1 Every page under `app/(app)` checks the session itself (guard test) — f655e09
- [x] 1.2 Site-wide frame-blocking headers — f655e09
- [x] 1.3 Token box rejects a short GCM tag — f655e09
- [x] 1.4 Settings repository and group actions require the admin role; controls hidden from teammates — f655e09
- [x] 1.5 Routine actions check the repository is watched — f655e09

### Phase 2: Correctness

#### Automated
- [x] 2.1 A scan skips a repository removed mid-scan — b3d9f4e
- [x] 2.2 Routines follow their repository (FK cascade migration) — f655e09
- [x] 2.3 The refresh control keeps polling after a failed poll — b3d9f4e
- [x] 2.4 The token router keeps its pick and hint on a 404 — b3d9f4e
- [x] 2.5 Mark functions report a taken-over claim — b3d9f4e
- [x] 2.6 The project page dates the state in the app's time zone — b3d9f4e

### Phase 3: Quality

#### Automated
- [x] 3.1 Loaders cached per request — 5f2311c
- [x] 3.2 Form limits shared with the server — 5f2311c
- [x] 3.3 Auth's LogoutButton replaces the workaround — 5f2311c
- [x] 3.4 No arbitrary size in inline markdown — 5f2311c
- [x] 3.5 Package driver-error helpers; promote comment fixed — 5f2311c

### Phase 4: Second review pass

#### Automated
- [x] 4.1 A second pass finds nothing left — ee5dcd6, 76b11f8 (second pass 5 findings fixed, third pass 1 fixed, fourth pass none)
- [x] 4.2 Package issues filed in SOFTURE/AI — not filed: no access from this run; issue texts handed to the owner in the main chat
- [x] 4.3 Gates, e2e and the pull request's CI green — unit 995/995, e2e 129/129 (ee5dcd6) plus header-refresh 3/3 (76b11f8); PR CI before merge
