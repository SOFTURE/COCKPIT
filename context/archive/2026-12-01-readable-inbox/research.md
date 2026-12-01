# Research: readable-inbox

## Today
- `src/inbox/inbox-row.tsx` renders the theme's `ListEntry`: the whole `entry.text` as the title (InlineMarkdown), a
  muted facts line (project, kind badge, item badge, age, `from <file>`), and the `AnswerForm` (Yes/No/Later, note,
  confirm) in the right column. Used by `app/(app)/inbox/page.tsx` (waiting and put-off lists) and
  `src/project-page/project-page-sections.tsx` (`EntriesSection`).
- `src/inbox/build-inbox.ts` builds `InboxRow` from each project's stored state; the state also lists the active and
  queued roadmaps with `path` and `title`, which can name an entry's source roadmap.
- `owner_queue[]` (state.schema.json of `@softure-ai/skills` 0.42.1): `id, kind, source, item, since, text`;
  `additionalProperties: false`. `text` is the checkbox line, often `**ID**: …` with a `(carried over from <slug>)` tail.
- The theme exports `Dialog`/`DialogContent` (sizes incl. `wide`, touch close button); `src/projects/project-group-forms.tsx`
  already uses it.
- `createStampDateFormatter` formats a bare `YYYY-MM-DD` day in the app's locale.
- E2e specs that answer entries: `answer`, `team`, `project-page`, `routine-steps`, `row-facts`; `inbox` checks the
  secret hint on the row; `polish` looks for the Yes button on `/inbox`.

## Decision
- No new data: the title is derived from the text (first clause of three words or more, else the opening words cut at
  80 characters); the roadmap title comes from the state; Polish context comes from COCKPIT's message dictionary.
  Structured, translated fields are the projects' job (SOFTURE/SKILLS#118).
