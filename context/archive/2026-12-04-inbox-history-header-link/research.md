# Research: inbox-history-header-link

## How it works today
- `app/(app)/inbox/page.tsx` renders `PageTabs` "Inbox sections" (Inbox, Answered earlier, `?view=`), and inside the
  Inbox view a second `PageTabs` "Projects with entries" (All + one per project, `?project=`).
- `src/inbox/inbox-view.ts`: `INBOX_VIEWS`, `pickInboxView`, `getInboxViewHref`, and `getRecentHistory` (7-day window).
- Header actions: `PageLayout` (`src/shell/page-layout.tsx`) passes `actions` to the theme's page header, on the right
  of the title row from md up, under it on a phone.
- `ActionLink` (outline button that is a link, 44 px on a phone, 28 px from md) is defined in
  `src/project-page/project-page-sections.tsx` and used by the project and roadmap pages; Settings has its own copy
  with the same classes; `ACTION_SIZE` is repeated in three files.
- The project page's History link (`/projects/<owner>/<name>/history`) is the model: header link, a page below with crumbs.
- `app/(app)/inbox/loading.tsx` covers nested routes; `isActivePath` marks Inbox active for `/inbox/history`.
- `tests/shell/page-layout.test.ts` requires every page under `app/(app)` to render through `PageLayout`.

## Touched
- `app/(app)/inbox/page.tsx`, new `app/(app)/inbox/history/page.tsx`, `src/inbox/inbox-view.ts`,
  `messages/en.ts`, `messages/pl.ts`, new `src/shell/action-link.tsx`, `src/project-page/project-page-sections.tsx`,
  `app/(app)/projects/[owner]/[name]/page.tsx`, `app/(app)/projects/[owner]/[name]/roadmaps/[slug]/page.tsx`,
  `app/(app)/settings/(main)/page.tsx`, `src/projects/repository-list-field.tsx`.
- Tests: `tests/inbox/inbox-view.test.ts`, new `tests/shell/action-link.test.tsx`, `e2e/inbox-tabs.spec.ts`,
  `e2e/row-facts.spec.ts` (goes to `/inbox?view=answered`).

## SOFTURE modules
The theme's `PageHeader` `actions` slot is the header action slot; no gap found.
